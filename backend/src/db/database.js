import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.VERCEL
  ? '/tmp/scamshield-data'
  : path.resolve(__dirname, '../../data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'scamshield.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('guest','user','family_member','moderator','admin')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
      language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','kn','hi')),
      elderly_mode INTEGER NOT NULL DEFAULT 0,
      privacy_first INTEGER NOT NULL DEFAULT 1,
      retention_days INTEGER NOT NULL DEFAULT 90,
      two_factor_enabled INTEGER NOT NULL DEFAULT 1,
      two_factor_secret TEXT,
      backup_codes TEXT,
      safety_score INTEGER NOT NULL DEFAULT 50,
      knowledge_score INTEGER NOT NULL DEFAULT 0,
      badges TEXT NOT NULL DEFAULT '[]',
      family_group_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS auth_challenges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      otp_code TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'totp_or_otp',
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scans (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      input_type TEXT NOT NULL,
      raw_content TEXT,
      redacted_content TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      privacy_redacted INTEGER NOT NULL DEFAULT 1,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS scan_results (
      id TEXT PRIMARY KEY,
      scan_id TEXT NOT NULL UNIQUE,
      risk_level TEXT NOT NULL CHECK(risk_level IN ('Safe','Suspicious','High Risk')),
      risk_score INTEGER NOT NULL,
      scam_category TEXT NOT NULL,
      confidence_label TEXT NOT NULL,
      confidence_summary TEXT NOT NULL,
      manipulation_tactics TEXT NOT NULL DEFAULT '[]',
      suspicious_phrases TEXT NOT NULL DEFAULT '[]',
      indicators TEXT NOT NULL DEFAULT '[]',
      similarity_matches TEXT NOT NULL DEFAULT '[]',
      explanation_en TEXT NOT NULL,
      explanation_kn TEXT NOT NULL,
      explanation_hi TEXT NOT NULL,
      recommended_actions TEXT NOT NULL DEFAULT '[]',
      ai_metrics TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scam_conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL,
      messages_json TEXT NOT NULL,
      stages_json TEXT NOT NULL,
      manipulation_summary TEXT NOT NULL,
      overall_risk TEXT NOT NULL,
      scam_category TEXT NOT NULL,
      conclusion_en TEXT NOT NULL,
      conclusion_kn TEXT NOT NULL,
      conclusion_hi TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS threat_indicators (
      id TEXT PRIMARY KEY,
      indicator_type TEXT NOT NULL CHECK(indicator_type IN ('url','domain','phone','email','keyword_pattern','upi','brand_impersonation')),
      value TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('low','medium','high','critical')),
      source TEXT NOT NULL DEFAULT 'AI Scam Shield Intel',
      description TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS community_reports (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      indicator_type TEXT NOT NULL,
      indicator_value TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      evidence_snippet TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected','duplicate')),
      duplicate_of TEXT,
      report_count INTEGER NOT NULL DEFAULT 1,
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS verified_alerts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('medium','high','critical')),
      indicator_value TEXT NOT NULL,
      summary TEXT NOT NULL,
      prevention_tip TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'India',
      report_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS family_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      invite_code TEXT UNIQUE NOT NULL,
      share_high_risk_alerts INTEGER NOT NULL DEFAULT 1,
      share_weekly_digest INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trusted_contacts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      relation TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      notify_on_emergency INTEGER NOT NULL DEFAULT 1,
      consent_granted INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS quizzes (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      question_en TEXT NOT NULL,
      question_kn TEXT NOT NULL,
      question_hi TEXT NOT NULL,
      scenario_text TEXT,
      options_json TEXT NOT NULL,
      correct_index INTEGER NOT NULL,
      explanation_en TEXT NOT NULL,
      explanation_kn TEXT NOT NULL,
      explanation_hi TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quiz_results (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      quiz_id TEXT NOT NULL,
      selected_index INTEGER NOT NULL,
      is_correct INTEGER NOT NULL,
      points_earned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS emergency_cases (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      incident_type TEXT NOT NULL,
      checklist_json TEXT NOT NULL,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','stabilized','reported')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      scan_id TEXT NOT NULL,
      user_id TEXT,
      feedback_type TEXT NOT NULL CHECK(feedback_type IN ('accurate','false_positive','false_negative')),
      comment TEXT,
      reviewed INTEGER NOT NULL DEFAULT 0,
      admin_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_model_metrics (
      id TEXT PRIMARY KEY,
      model_version TEXT NOT NULL,
      precision_score REAL NOT NULL,
      recall_score REAL NOT NULL,
      f1_score REAL NOT NULL,
      false_positive_rate REAL NOT NULL,
      total_evaluated INTEGER NOT NULL,
      notes TEXT,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedReferenceKnowledge();
}

// Seeds ONLY real cybersecurity reference knowledge, quizzes, and initial admin/system accounts (NO fake user scans or fake reports).
function seedReferenceKnowledge() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount === 0) {
    const adminPass = bcrypt.hashSync(process.env.ADMIN_INIT_PASSWORD || 'Shield@2026', 10);
    const adminSecret = 'NB2W45DFOIZA45DF';
    const backupCodes = JSON.stringify(['SHLD-8492', 'SHLD-1930', 'SHLD-4721', 'SHLD-6053']);

    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, language, two_factor_enabled, two_factor_secret, backup_codes, safety_score, knowledge_score, badges)
      VALUES (?, ?, ?, ?, 'admin', 'en', 1, ?, ?, 100, 0, '["System Administrator"]')
    `).run('usr-admin-01', 'Security Administrator', 'admin@scamshield.ai', adminPass, adminSecret, backupCodes);
  }

  const indCount = db.prepare('SELECT COUNT(*) as c FROM threat_indicators').get().c;
  if (indCount === 0) {
    const patterns = [
      ['ind-01', 'keyword_pattern', 'pay registration fee', 'Fake Job Recruitment', 'high', 'Cyber Pattern Rule', 'Upfront registration fee demand before employment onboarding.'],
      ['ind-02', 'keyword_pattern', 'scan qr to receive', 'UPI / Payment Fraud', 'critical', 'NPCI Security Advisory', 'UPI QR codes only debit funds; scanning never receives money.'],
      ['ind-03', 'keyword_pattern', 'electricity connection will be disconnected', 'Utility / Electricity Scam', 'critical', '1930 Cyber Advisory', 'Impersonates power utility threatening night disconnection to coerce urgent payment/calls.'],
      ['ind-04', 'keyword_pattern', 'digital arrest', 'Digital Arrest / Impersonation', 'critical', 'I4C MHA Advisory', 'Fake law enforcement video-call extortion claiming parcel/Aadhaar misuse.'],
      ['ind-05', 'keyword_pattern', 'install anydesk', 'Remote Access Fraud', 'critical', 'RBI Cyber Advisory', 'Requests remote screen control app to steal banking/UPI credentials.'],
      ['ind-06', 'keyword_pattern', 'reward points expiring', 'Reward / Phishing Scam', 'high', 'Banking Cyber Advisory', 'Fake expiring credit/debit card reward points linking to credential harvesters.']
    ];
    const ins = db.prepare(`INSERT INTO threat_indicators (id, indicator_type, value, category, severity, source, description) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    for (const p of patterns) ins.run(...p);
  }

  const alertCount = db.prepare('SELECT COUNT(*) as c FROM verified_alerts').get().c;
  if (alertCount === 0) {
    const advisories = [
      ['adv-01', 'Official Advisory: Digital Arrest & Fake Police/TRAI Calls', 'Digital Arrest / Impersonation', 'critical', 'I4C / MHA Advisory', 'Law enforcement agencies NEVER conduct arrests or demand bail/escrow transfers over WhatsApp or Skype video calls.', 'Disconnect immediately, do not transfer money, and report on 1930 or cybercrime.gov.in.', 'Pan-India'],
      ['adv-02', 'Official Advisory: Electricity Disconnection SMS Fraud', 'Utility / Electricity Scam', 'high', 'State Discom Advisory', 'Messages warning power will be cut tonight and asking you to call a personal 10-digit mobile number or download an APK are fraudulent.', 'Verify bill status only on your official electricity board app or website.', 'Pan-India'],
      ['adv-03', 'Official Advisory: UPI QR & Collect-Request Fraud', 'UPI / Payment Fraud', 'critical', 'NPCI Advisory', 'You NEVER need to enter your UPI PIN or scan a QR code to receive money or refunds.', 'Decline unknown collect requests and verify balances inside your bank app.', 'Pan-India']
    ];
    const insA = db.prepare(`INSERT INTO verified_alerts (id, title, category, severity, indicator_value, summary, prevention_tip, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const a of advisories) insA.run(...a);
  }

  const quizCount = db.prepare('SELECT COUNT(*) as c FROM quizzes').get().c;
  if (quizCount === 0) {
    const quizzes = [
      [
        'qz-01',
        'Banking Phishing',
        'Beginner',
        'You receive an SMS: "Dear Customer, your bank account will be suspended today. Verify your details immediately using the link below." What should you do?',
        'ನಿಮಗೆ SMS ಬರುತ್ತದೆ: "ಆತ್ಮೀಯ ಗ್ರಾಹಕರೇ, ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಖಾತೆ ಇಂದು ಸ್ಥಗಿತಗೊಳ್ಳಲಿದೆ. ಕೆಳಗಿನ ಲಿಂಕ್ ಮೂಲಕ ತಕ್ಷಣ ಪರಿಶೀಲಿಸಿ." ನೀವು ಏನು ಮಾಡಬೇಕು?',
        'आपको एक SMS मिलता है: "प्रिय ग्राहक, आपका बैंक खाता आज बंद हो जाएगा। नीचे दिए गए लिंक से तुरंत सत्यापित करें।" आपको क्या करना चाहिए?',
        'Dear Customer, your bank account will be suspended today. Verify KYC via link.',
        JSON.stringify([
          'Click the link immediately to avoid suspension',
          'Verify through the official bank app or branch directly',
          'Share my OTP with the helpline number in the SMS',
          'Forward the link to friends to ask if it works'
        ]),
        1,
        'Always verify account alerts through your bank’s official app, website, or branch. Scammers create urgency to make you click phishing links.',
        'ಯಾವಾಗಲೂ ನಿಮ್ಮ ಬ್ಯಾಂಕ್‌ನ ಅಧಿಕೃತ ಆ್ಯಪ್, ವೆಬ್‌ಸೈಟ್ ಅಥವಾ ಶಾಖೆಯ ಮೂಲಕವೇ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ. ವಂಚಕರು ತರಾತುರಿ ಉಂಟುಮಾಡಿ ನಕಲಿ ಲಿಂಕ್ ಕ್ಲಿಕ್ ಮಾಡಿಸುತ್ತಾರೆ.',
        'हमेशा अपने बैंक के आधिकारिक ऐप, वेबसाइट या शाखा के माध्यम से ही जांच करें। धोखेबाज जल्दबाजी पैदा करके फ़िशिंग लिंक पर क्लिक करवाते हैं।'
      ],
      [
        'qz-02',
        'UPI Fraud',
        'Beginner',
        'A buyer on an online marketplace sends a QR code and says: "Scan this and enter your UPI PIN to receive your ₹5,000 payment." Is this safe?',
        'ಆನ್‌ಲೈನ್ ಮಾರಾಟದಲ್ಲಿ ಖರೀದಿದಾರರು QR ಕೋಡ್ ಕಳುಹಿಸಿ "₹5,000 ಪಡೆಯಲು ಇದನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ UPI PIN ನಮೂದಿಸಿ" ಎನ್ನುತ್ತಾರೆ. ಇದು ಸುರಕ್ಷಿತವೇ?',
        'एक खरीदार QR कोड भेजकर कहता है: "₹5,000 प्राप्त करने के लिए इसे स्कैन करें और अपना UPI PIN डालें।" क्या यह सुरक्षित है?',
        'Scan QR & enter UPI PIN to RECEIVE ₹5,000.',
        JSON.stringify([
          'Yes, UPI PIN is required both to send and receive money',
          'No! You never scan a QR code or enter your UPI PIN to RECEIVE money',
          'Yes, if the amount is below ₹10,000',
          'Only safe on weekends'
        ]),
        1,
        'You NEVER need to scan a QR code or enter your UPI PIN to receive money. Entering your PIN authorizes money leaving your account.',
        'ಹಣವನ್ನು ಪಡೆಯಲು ನೀವು ಎಂದಿಗೂ QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಬೇಕಾಗಿಲ್ಲ ಅಥವಾ UPI PIN ನಮೂದಿಸಬೇಕಾಗಿಲ್ಲ. PIN ನಮೂದಿಸಿದರೆ ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಕಡಿತವಾಗುತ್ತದೆ.',
        'पैसे प्राप्त करने के लिए आपको कभी भी QR कोड स्कैन करने या UPI PIN डालने की आवश्यकता नहीं होती है। PIN डालने से आपके खाते से पैसे कट जाते हैं।'
      ],
      [
        'qz-03',
        'Fake Job Scam',
        'Intermediate',
        'A WhatsApp recruiter offers ₹45,000/month for simple part-time work and asks for a ₹999 "refundable security deposit" and your Aadhaar copy. What is the biggest red flag?',
        'WhatsApp ನೇಮಕಾತಿದಾರರು ಸುಲಭ ಕೆಲಸಕ್ಕೆ ₹45,000/ತಿಂಗಳು ನೀಡಿ, ₹999 "ಮರುಪಾವತಿಸುವ ಭದ್ರತಾ ಠೇವಣಿ" ಮತ್ತು ಆಧಾರ್ ಪ್ರತಿ ಕೇಳುತ್ತಾರೆ. ಇಲ್ಲಿನ ದೊಡ್ಡ ಎಚ್ಚರಿಕೆಯ ಸಂಕೇತ ಯಾವುದು?',
        'एक WhatsApp रिक्रूटर आसान काम के लिए ₹45,000/माह देता है और ₹999 "रिफंडेबल सुरक्षा जमा" व आधार की कॉपी मांगता है। सबसे बड़ा खतरा क्या है?',
        'Salary ₹45,000/month! Pay ₹999 registration deposit + send Aadhaar.',
        JSON.stringify([
          'Legitimate companies never charge registration or security fees to hire you',
          'Part-time jobs are always illegal',
          'WhatsApp messages are always encrypted',
          'The salary is in Indian Rupees'
        ]),
        0,
        'Genuine employers do not ask job applicants to pay registration, training, or kit fees before joining, nor do they collect Aadhaar/bank details over unverified chats.',
        'ನಿಜವಾದ ಕಂಪನಿಗಳು ಉದ್ಯೋಗಕ್ಕೆ ಸೇರುವ ಮೊದಲು ನೋಂದಣಿ ಅಥವಾ ತರಬೇತಿ ಶುಲ್ಕವನ್ನು ಕೇಳುವುದಿಲ್ಲ ಮತ್ತು ಅನಧಿಕೃತ ಚಾಟ್‌ನಲ್ಲಿ ಆಧಾರ್/ಬ್ಯಾಂಕ್ ವಿವರ ಕೇಳುವುದಿಲ್ಲ.',
        'असली कंपनियां नौकरी देने से पहले पंजीकरण या सुरक्षा शुल्क नहीं मांगतीं, न ही अनौपचारिक चैट पर आधार/बैंक विवरण मांगती हैं।'
      ],
      [
        'qz-04',
        'Deepfake & Voice Impersonation',
        'Intermediate',
        'You receive an urgent voice note sounding like your relative asking for ₹20,000 immediately to a stranger’s UPI ID because their phone is broken. What should you do first?',
        'ನಿಮ್ಮ ಸಂಬಂಧಿಕರ ಧ್ವನಿಯಂತೆ ಕೇಳುವ ತುರ್ತು ವಾಯ್ಸ್ ನೋಟ್ ಬಂದು, ಅಪರಿಚಿತರ UPI ಗೆ ₹20,000 ಕಳುಹಿಸಲು ಕೇಳಿದರೆ ನೀವು ಮೊದಲು ಏನು ಮಾಡಬೇಕು?',
        'आपको अपने रिश्तेदार जैसी आवाज़ में एक ज़रूरी वॉइस नोट मिलता है जिसमें अनजान UPI पर ₹20,000 भेजने को कहा जाता है। आपको सबसे पहले क्या करना चाहिए?',
        'Voice Note: "My phone is damaged, send ₹20,000 urgent to friend UPI!"',
        JSON.stringify([
          'Send half the amount first',
          'Call your relative directly on their known phone number or ask a private family verification question',
          'Reply on the same unknown number asking for their photo',
          'Share your bank login so they can transfer it'
        ]),
        1,
        'AI voice cloning can mimic familiar voices from short social media clips. Always verify through an independent call to their real number.',
        'AI ವಾಯ್ಸ್ ಕ್ಲೋನಿಂಗ್ ಪರಿಚಿತ ಧ್ವನಿಯನ್ನು ಅನುಕರಿಸಬಲ್ಲದು. ಯಾವಾಗಲೂ ಅವರ ನಿಜವಾದ ಸಂಖ್ಯೆಗೆ ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.',
        'AI वॉइस क्लोनिंग परिचित आवाज़ की नकल कर सकती है। हमेशा उनके असली नंबर पर सीधे कॉल करके पुष्टि करें।'
      ]
    ];
    const insertQuiz = db.prepare(`
      INSERT INTO quizzes (id, category, difficulty, question_en, question_kn, question_hi, scenario_text, options_json, correct_index, explanation_en, explanation_kn, explanation_hi)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const q of quizzes) insertQuiz.run(...q);
  }
}

export default db;
