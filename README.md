# AI Scam Shield — Intelligent Digital Fraud Detection & Prevention System

**Tagline:** *Detect. Explain. Prevent. Protect.*  
**Live Deployment:** https://ai-scam-shield-beige.vercel.app

AI Scam Shield is a full-stack cybersecurity and AI/ML web platform built to detect digital fraud across multiple content formats, reconstruct multi-stage scam conversations, explain manipulation tactics in multiple languages (English, Kannada, Hindi), educate users proactively, and guide emergency fraud recovery.

---

## Core Pillars & Key Features

1. **Detect — Unified Multi-Format AI Scanner (`/scanner`)**
   - Analyzes **WhatsApp/Chat**, **URLs & Domains**, **Phishing Emails**, **Email Headers (`SPF`/`DKIM`/`DMARC`)**, **SMS**, **Job Offers**, **Investment/Crypto**, **Online Shopping**, **Phone Risk**, and **Voice/Deepfake Transcripts**.
   - **Screenshot OCR** (`tesseract.js`) & **QR Code Decoding** (`jimp` + `jsqr`).
   - **Suspicious File Inspector** (SHA-256 hashing + magic-byte signature verification — never executes uploaded files).
   - **Voice Input** (browser speech dictation in EN/KN/HI).

2. **Explain — AI Intelligence Center (`/intelligence`)**
   - **Scam Journey Reconstruction** (signature feature): Maps multi-message conversations into sequential stages (*Trust Building → Attractive Offer → Urgency/Fear Escalation → Payment Request → Personal Information Request*).
   - **Psychological Manipulation Detector**: Identifies Urgency, Fear, Greed, Authority, Secrecy, and Credential Demands with phrase highlighting.
   - **Multilingual Explainable AI**: Outputs clear explanations in **English**, **ಕನ್ನಡ (Kannada)**, and **हिंदी (Hindi)**.
   - **AI Safety Assistant** & **Downloadable PDF Evidence Reports** (`pdfkit`).

3. **Prevent — Proactive Prevention, Family Guardian & Learning Zone**
   - **Before You Pay (UPI/Bank)**, **Before You Click**, **Suspicious Request Checker**, and **Live Safe Link Preview** (real DNS `A`/`MX`, `SPF`/`DMARC` TXT, SSL/TLS certificate, and HTTP redirect checks).
   - **Family Guardian (`/family`)**: Family protection groups, trusted emergency contacts, consent-based high-risk alert sharing, and **Elderly-Friendly Large Interface** toggle.
   - **Learning Zone (`/learn`)**: Interactive Scam Simulator, Real vs Fake Challenge, and EN/KN/HI quizzes with Knowledge Score & badges.

4. **Protect — Emergency Recovery, Community Intel & 2FA Security**
   - **Mandatory Login & 2FA Gate (`/auth`)**: `bcryptjs` password hashing, JWT sessions, RFC 6238 Authenticator TOTP QR setup, and single-use backup recovery codes.
   - **Privacy-First Scan**: Automatic PII redaction (Aadhaar, PAN, phone numbers, emails, OTP/PIN) before storage, plus user scan-history deletion controls.
   - **Emergency Mode (`/emergency`)**: Step-by-step action checklists, evidence preservation guide, and official India **1930** helpline / `cybercrime.gov.in` guidance.
   - **Community Scam Intel (`/community`)** & **Admin/Moderator Portal (`/admin`)**: Duplicate-detecting community reporting, SVG Scam Connection Graph, moderator verification queue, threat DB management, and live AI telemetry.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Lucide React, Recharts
- **Backend:** Node.js 24 (`node:sqlite`), Express.js, Helmet, CORS, Rate Limiting, JWT, `bcryptjs`
- **AI / Media / Reports:** Naive Bayes ML classifier, NLP manipulation & similarity engine, `tesseract.js` (OCR), `jsqr` + `jimp` (QR & magic-byte checks), `pdfkit` (PDF reports), `qrcode` (2FA TOTP)
- **Deployment:** Vercel (`vercel.json` + `api/index.js`), Render (`render.yaml`), Docker (`Dockerfile`)

---

## Local & Offline Setup

```bash
# 1. Install dependencies & build frontend
npm run build:all

# 2. Run backend tests
npm run test:backend

# 3. Start unified production server (works offline at http://localhost:5000)
npm start
```

For concurrent development servers (`http://localhost:5173` + `http://localhost:5000`):
```bash
npm run dev
```

*(Default admin seed email in fresh database: `admin@scamshield.ai` with initial password configured via `ADMIN_INIT_PASSWORD` / `Shield@2026`.)*
