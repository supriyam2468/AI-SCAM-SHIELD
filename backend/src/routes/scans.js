import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import db from '../db/database.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import {
  answerSafetyQuestion,
  analyzeConversationJourney,
  decodeQrFromImageBuffer,
  extractTextFromImageBuffer,
  inspectDomainInfo,
  inspectFileMagicBytes,
  runUnifiedAnalysis
} from '../services/aiEngine.js';
import { streamScanPdfReport } from '../services/pdfService.js';

const router = express.Router();

// Secure file upload configuration: in-memory buffer, max 6MB, strict type check, never executes files
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024 }
});

function formatScanRow(row) {
  if (!row) return null;
  const meta = JSON.parse(row.metadata || '{}');
  return {
    scanId: row.id,
    userId: row.user_id,
    inputType: row.input_type,
    redactedContent: row.redacted_content,
    language: row.language,
    privacyRedacted: Boolean(row.privacy_redacted),
    metadata: meta,
    riskLevel: row.risk_level,
    riskScore: row.risk_score,
    scamCategory: row.scam_category,
    confidenceLabel: row.confidence_label,
    confidenceSummary: row.confidence_summary,
    manipulationTactics: JSON.parse(row.manipulation_tactics || '[]'),
    suspiciousPhrases: JSON.parse(row.suspicious_phrases || '[]'),
    indicators: JSON.parse(row.indicators || '[]'),
    similarityMatches: JSON.parse(row.similarity_matches || '[]'),
    explanation: {
      en: row.explanation_en,
      kn: row.explanation_kn,
      hi: row.explanation_hi
    },
    recommendedActions: JSON.parse(row.recommended_actions || '[]'),
    aiMetrics: JSON.parse(row.ai_metrics || '{}'),
    createdAt: row.created_at
  };
}

// POST /api/scans/analyze
router.post('/analyze', optionalAuth, async (req, res) => {
  try {
    const { inputType = 'text', content, language = 'en', privacyFirst = true, metadata = {} } = req.body || {};
    if (!content || String(content).trim().length < 2) {
      return res.status(400).json({ error: 'Please provide text, a URL, header, phone number, or message to analyze.' });
    }
    const result = await runUnifiedAnalysis({
      userId: req.user?.id || null,
      inputType,
      content: String(content),
      language,
      privacyFirst: Boolean(privacyFirst),
      metadata
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/scans/upload (Screenshot OCR, QR Decode, or Suspicious File Check)
router.post('/upload', optionalAuth, upload.single('file'), async (req, res) => {
  try {
    const { mode = 'screenshot', language = 'en', privacyFirst = 'true' } = req.body || {};
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded.' });

    const usePrivacy = privacyFirst !== 'false';
    const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

    if (mode === 'screenshot') {
      if (!file.mimetype.startsWith('image/')) {
        return res.status(400).json({ error: 'Screenshot OCR requires an image file (PNG, JPG, WEBP).' });
      }
      const extractedText = await extractTextFromImageBuffer(file.buffer);
      const textToAnalyze =
        extractedText && extractedText.length > 3
          ? extractedText
          : `[OCR Notice] Could not detect clear printed text in ${file.originalname}.`;
      const result = await runUnifiedAnalysis({
        userId: req.user?.id || null,
        inputType: 'screenshot_ocr',
        content: textToAnalyze,
        language,
        privacyFirst: usePrivacy,
        metadata: { fileName: file.originalname, fileSize: file.size, sha256, ocrLength: extractedText.length }
      });
      return res.json({ ...result, extractedText });
    }

    if (mode === 'qr') {
      if (!file.mimetype.startsWith('image/')) {
        return res.status(400).json({ error: 'QR scanner requires an image file (PNG, JPG).' });
      }
      const qrPayload = await decodeQrFromImageBuffer(file.buffer);
      if (!qrPayload) {
        return res.status(422).json({ error: 'No readable QR code found in the uploaded image. Try a clearer crop.' });
      }
      const result = await runUnifiedAnalysis({
        userId: req.user?.id || null,
        inputType: 'qr_code',
        content: qrPayload,
        language,
        privacyFirst: usePrivacy,
        metadata: { fileName: file.originalname, sha256, decodedQrPayload: qrPayload }
      });
      return res.json({ ...result, decodedQrPayload: qrPayload });
    }

    // Suspicious File Checker mode (safe inspection only — never executes)
    const magicCheck = inspectFileMagicBytes(file.buffer, file.originalname);
    const result = await runUnifiedAnalysis({
      userId: req.user?.id || null,
      inputType: 'file',
      content: `Uploaded File: ${file.originalname} | MIME: ${file.mimetype} | Size: ${file.size} bytes | MagicHeader: ${magicCheck.hexHeader} | SHA-256: ${sha256}`,
      language,
      privacyFirst: usePrivacy,
      metadata: { fileName: file.originalname, mimeType: file.mimetype, fileSize: file.size, sha256, magicCheck }
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/scans/journey — Scam Journey Reconstruction
router.post('/journey', optionalAuth, (req, res) => {
  try {
    const { title, messages, language = 'en' } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Provide at least one message turn to reconstruct the scam journey.' });
    }
    const result = analyzeConversationJourney({
      userId: req.user?.id || null,
      title: title || 'Conversation Scam Journey',
      messages,
      language
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/scans/journeys/list
router.get('/journeys/list', optionalAuth, (req, res) => {
  const rows = req.user
    ? db.prepare('SELECT * FROM scam_conversations WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 20').all(req.user.id)
    : db.prepare('SELECT * FROM scam_conversations ORDER BY created_at DESC LIMIT 5').all();

  res.json(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      messages: JSON.parse(r.messages_json),
      stages: JSON.parse(r.stages_json),
      manipulationSummary: JSON.parse(r.manipulation_summary),
      overallRisk: r.overall_risk,
      scamCategory: r.scam_category,
      conclusion: { en: r.conclusion_en, kn: r.conclusion_kn, hi: r.conclusion_hi },
      createdAt: r.created_at
    }))
  );
});

// POST /api/scans/assistant — AI Safety Assistant
router.post('/assistant', optionalAuth, (req, res) => {
  const { question, language = 'en' } = req.body || {};
  if (!question || String(question).trim().length < 2) {
    return res.status(400).json({ error: 'Please type a safety question.' });
  }
  const answer = answerSafetyQuestion({ question, language, userId: req.user?.id || null });
  res.json(answer);
});

// POST /api/scans/domain-info — Safe Domain & DNS Preview (no user browser navigation)
router.post('/domain-info', optionalAuth, async (req, res) => {
  const { urlOrDomain } = req.body || {};
  if (!urlOrDomain) return res.status(400).json({ error: 'Provide a domain or URL.' });
  const info = await inspectDomainInfo(urlOrDomain);
  res.json(info);
});

// POST /api/scans/proactive-check — Before You Click / Before You Pay / Suspicious Request
router.post('/proactive-check', optionalAuth, async (req, res) => {
  const { tool = 'before_pay', answers = {}, input = '', language = 'en' } = req.body || {};
  const warnings = [];
  let riskPoints = 0;

  if (tool === 'before_pay') {
    if (answers.askedToScanQrToReceive) {
      warnings.push('CRITICAL: You never scan a QR code or enter a UPI PIN to RECEIVE money.');
      riskPoints += 55;
    }
    if (answers.unverifiedSellerOrUrgent) {
      warnings.push('Urgency or prepaid-only demands from unverified sellers are common in shopping and job scams.');
      riskPoints += 25;
    }
    if (answers.registrationOrCustomsFee) {
      warnings.push('Upfront registration, KYC, or customs release fees are classic advance-fee fraud.');
      riskPoints += 45;
    }
    if (answers.promisedHighReturns) {
      warnings.push('Guaranteed or doubled returns indicate likely investment fraud.');
      riskPoints += 45;
    }
  } else if (tool === 'before_click') {
    if (answers.unexpectedUrgentMessage) {
      warnings.push('Unexpected urgent threats (account suspension, parcel held) are hallmark phishing tactics.');
      riskPoints += 30;
    }
    if (answers.asksForOtpOrLogin) {
      warnings.push('Links requesting netbanking login, KYC PAN, or OTP outside official apps should not be opened.');
      riskPoints += 45;
    }
    if (answers.shortenedOrOddDomain) {
      warnings.push('Shortened links or unusual TLDs (.xyz, .top, .site) hide lookalike phishing sites.');
      riskPoints += 30;
    }
  } else if (tool === 'suspicious_request') {
    if (answers.askedForOtpOrPin) {
      warnings.push('Legitimate banks, police, and support agents NEVER ask for your OTP, CVV, or UPI PIN.');
      riskPoints += 60;
    }
    if (answers.askedRemoteAccessApp) {
      warnings.push('Installing AnyDesk, TeamViewer, or QuickSupport gives strangers full control of your device & banking apps.');
      riskPoints += 60;
    }
    if (answers.askedAadhaarOrBankOverChat) {
      warnings.push('Avoid sending Aadhaar/PAN photos or bank passbook images over informal WhatsApp/Telegram chats.');
      riskPoints += 35;
    }
  }

  let scanSummary = null;
  if (input && String(input).trim().length >= 3) {
    scanSummary = await runUnifiedAnalysis({
      userId: req.user?.id || null,
      inputType: tool,
      content: String(input),
      language,
      privacyFirst: true
    });
    riskPoints = Math.max(riskPoints, scanSummary.riskScore);
  }

  const decision = riskPoints >= 50 ? 'STOP — Do Not Proceed' : riskPoints >= 25 ? 'VERIFY — Check Official Channel First' : 'LOW RISK — Stay Alert';
  res.json({
    tool,
    decision,
    riskScore: Math.min(98, riskPoints),
    warnings,
    scanSummary
  });
});

// GET /api/scans — History
router.get('/', optionalAuth, (req, res) => {
  const { risk, type, q } = req.query;
  let sql = `
    SELECT s.*, sr.risk_level, sr.risk_score, sr.scam_category, sr.confidence_label, sr.confidence_summary,
           sr.manipulation_tactics, sr.suspicious_phrases, sr.indicators, sr.similarity_matches,
           sr.explanation_en, sr.explanation_kn, sr.explanation_hi, sr.recommended_actions, sr.ai_metrics
    FROM scans s
    JOIN scan_results sr ON sr.scan_id = s.id
    WHERE 1=1
  `;
  const params = [];
  if (req.user) {
    sql += ` AND (s.user_id = ? OR s.user_id IS NULL)`;
    params.push(req.user.id);
  } else {
    sql += ` AND s.user_id IS NULL`;
  }
  if (risk && risk !== 'All') {
    sql += ` AND sr.risk_level = ?`;
    params.push(risk);
  }
  if (type && type !== 'All') {
    sql += ` AND s.input_type = ?`;
    params.push(type);
  }
  if (q) {
    sql += ` AND (lower(s.redacted_content) LIKE ? OR lower(sr.scam_category) LIKE ?)`;
    params.push(`%${String(q).toLowerCase()}%`, `%${String(q).toLowerCase()}%`);
  }
  sql += ` ORDER BY s.created_at DESC LIMIT 50`;

  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(formatScanRow));
});

// GET /api/scans/:id
router.get('/:id', optionalAuth, (req, res) => {
  const row = db
    .prepare(`
      SELECT s.*, sr.risk_level, sr.risk_score, sr.scam_category, sr.confidence_label, sr.confidence_summary,
             sr.manipulation_tactics, sr.suspicious_phrases, sr.indicators, sr.similarity_matches,
             sr.explanation_en, sr.explanation_kn, sr.explanation_hi, sr.recommended_actions, sr.ai_metrics
      FROM scans s
      JOIN scan_results sr ON sr.scan_id = s.id
      WHERE s.id = ?
    `)
    .get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Scan record not found.' });
  res.json(formatScanRow(row));
});

// GET /api/scans/:id/pdf
router.get('/:id/pdf', optionalAuth, (req, res) => {
  const row = db
    .prepare(`
      SELECT s.*, sr.risk_level, sr.risk_score, sr.scam_category, sr.confidence_label, sr.confidence_summary,
             sr.manipulation_tactics, sr.suspicious_phrases, sr.indicators, sr.similarity_matches,
             sr.explanation_en, sr.explanation_kn, sr.explanation_hi, sr.recommended_actions, sr.ai_metrics
      FROM scans s
      JOIN scan_results sr ON sr.scan_id = s.id
      WHERE s.id = ?
    `)
    .get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Scan record not found.' });
  streamScanPdfReport(res, formatScanRow(row));
});

// DELETE /api/scans/:id
router.delete('/:id', requireAuth, (req, res) => {
  const info = db.prepare('DELETE FROM scans WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Scan not found or not owned by user.' });
  res.json({ deleted: true });
});

// DELETE /api/scans (Clear all user history)
router.delete('/', requireAuth, (req, res) => {
  const info = db.prepare('DELETE FROM scans WHERE user_id = ?').run(req.user.id);
  res.json({ deletedCount: info.changes });
});

// POST /api/scans/:id/feedback
router.post('/:id/feedback', optionalAuth, (req, res) => {
  const { feedbackType, comment = '' } = req.body || {};
  if (!['accurate', 'false_positive', 'false_negative'].includes(feedbackType)) {
    return res.status(400).json({ error: 'Invalid feedbackType.' });
  }
  const scan = db.prepare('SELECT id FROM scans WHERE id = ?').get(req.params.id);
  if (!scan) return res.status(404).json({ error: 'Scan not found.' });

  const fbId = `fb-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`INSERT INTO feedback (id, scan_id, user_id, feedback_type, comment) VALUES (?, ?, ?, ?, ?)`).run(
    fbId,
    req.params.id,
    req.user?.id || null,
    feedbackType,
    String(comment).slice(0, 500)
  );
  res.status(201).json({ id: fbId, message: 'Thank you! Your feedback helps calibrate our AI detection engine.' });
});

export default router;
