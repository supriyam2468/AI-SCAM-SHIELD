import dns from 'node:dns/promises';
import tls from 'node:tls';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import Jimp from 'jimp';
import jsQR from 'jsqr';
import Tesseract from 'tesseract.js';
import db from '../db/database.js';
import { redactSensitiveData } from '../middleware/auth.js';

const __aiDir = path.dirname(fileURLToPath(import.meta.url));
const localTessdataDir = path.resolve(__aiDir, '../../data/tessdata');

// ---------- 1. Expanded Real-World Scam Classifier (Naive Bayes) ----------
const TRAINING_SAMPLES = [
  // Banking / KYC Phishing
  { label: 'Banking / KYC Phishing', text: 'dear customer bank account suspended today verify kyc pan aadhaar click link sbi hdfc icici netbanking blocked' },
  { label: 'Banking / KYC Phishing', text: 'urgent yono kyc expired update your pan card immediately via link to avoid account freeze' },
  { label: 'Banking / KYC Phishing', text: 'your debit credit card has been blocked temporarily update mobile number kyc verify now' },
  { label: 'Banking / KYC Phishing', text: 'dear user sbi credit card reward points worth rs 8450 expiring today click link to redeem' },
  // Utility / Electricity Scam
  { label: 'Utility / Electricity Scam', text: 'your electricity power connection will be disconnected tonight 9:30 pm previous month bill not updated call officer' },
  { label: 'Utility / Electricity Scam', text: 'bescom msedcl tneb power bill pending update immediately call electricity board officer mobile' },
  // Digital Arrest / Law Enforcement / TRAI / Customs
  { label: 'Digital Arrest / Impersonation', text: 'trai sim card will be blocked within 2 hours aadhaar misused mumbai police cbi cyber cell narcotics' },
  { label: 'Digital Arrest / Impersonation', text: 'illegal parcel fedex dhl customs clearance drugs passport arrest warrant stay on video call skype digital arrest' },
  // Fake Job / Task Recruitment
  { label: 'Fake Job Recruitment', text: 'congratulations selected work from home salary 45000 month pay 999 registration fee send aadhaar bank passbook' },
  { label: 'Fake Job Recruitment', text: 'part time online job daily income rs 3000 to 8000 like youtube videos google review telegram hr manager hiring' },
  { label: 'Fake Job Recruitment', text: 'amazon flipkart meesho hr hiring part time workers earn daily from mobile contact whatsapp telegram' },
  // Fake Investment / Crypto
  { label: 'Fake Investment', text: 'guaranteed 300 percent returns crypto trading telegram group double your money in 24 hours deposit usdt upi' },
  { label: 'Fake Investment', text: 'vip stock market trading tips guaranteed daily profit join whatsapp group minimum investment deposit' },
  // UPI / Payment / Lottery / Tax Refund
  { label: 'UPI / Payment Fraud', text: 'scan qr code enter upi pin to receive 5000 cashback refund olx buyer payment collect request' },
  { label: 'UPI / Payment Fraud', text: 'congratulations you won lottery prize lucky draw claim reward gift voucher pay processing fee' },
  { label: 'UPI / Payment Fraud', text: 'income tax itr refund approved click link submit bank account details to claim refund amount' },
  { label: 'UPI / Payment Fraud', text: 'pre approved instant personal loan zero cibil low interest pay processing fee now' },
  // Online Shopping / Delivery
  { label: 'Online Shopping Scam', text: 'flash sale iphone 90 percent off limited 10 minutes prepaid upi only no cod fake seller' },
  { label: 'Delivery / Parcel Scam', text: 'india post parcel delivery failed incomplete address warehouse click link update address pay rs 25 redelivery fee' },
  // Customer Care / Remote Access
  { label: 'Customer Care / Tech Support', text: 'install anydesk teamviewer quicksupport rustdesk for refund verification share screen otp customer care' },
  // Emergency Relative / Friend Impersonation
  { label: 'Identity / Emergency Impersonation', text: 'mom dad phone broken hospital emergency stuck at airport send urgent money to friend upi do not call' },
  // Legitimate Everyday Messages (balanced so real benign texts stay Safe)
  { label: 'Legitimate Notification', text: 'your order has been shipped track inside the official app delivery expected tomorrow thank you' },
  { label: 'Legitimate Notification', text: 'team meeting scheduled for 3 pm tomorrow please review the project slides before joining' },
  { label: 'Legitimate Notification', text: 'monthly bank statement is ready in your official banking app remember never share otp with anyone' },
  { label: 'Legitimate Notification', text: 'hi can we meet for coffee at 5 pm near indiranagar metro station let me know if that works' },
  { label: 'Legitimate Notification', text: 'happy birthday wishing you a wonderful year ahead hope we catch up this weekend' },
  { label: 'Legitimate Notification', text: 'reminder your dentist appointment is confirmed for friday morning at 10 30 am' }
];

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0c80-\u0cff\u0900-\u097f₹]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

const classCounts = {};
const wordCounts = {};
const vocab = new Set();
let totalDocs = 0;

for (const sample of TRAINING_SAMPLES) {
  totalDocs += 1;
  classCounts[sample.label] = (classCounts[sample.label] || 0) + 1;
  wordCounts[sample.label] = wordCounts[sample.label] || {};
  for (const tok of tokenize(sample.text)) {
    vocab.add(tok);
    wordCounts[sample.label][tok] = (wordCounts[sample.label][tok] || 0) + 1;
  }
}

export function classifyWithNaiveBayes(text) {
  const tokens = tokenize(text);
  if (tokens.length === 0) return { label: 'Legitimate Notification', probability: 0.5 };
  const vocabSize = vocab.size || 1;
  let bestLabel = 'Legitimate Notification';
  let bestScore = -Infinity;
  const scores = {};

  for (const label of Object.keys(classCounts)) {
    const prior = Math.log(classCounts[label] / totalDocs);
    const totalWordsInClass = Object.values(wordCounts[label]).reduce((a, b) => a + b, 0);
    let logProb = prior;
    for (const tok of tokens) {
      const count = wordCounts[label][tok] || 0;
      logProb += Math.log((count + 1) / (totalWordsInClass + vocabSize));
    }
    scores[label] = logProb;
    if (logProb > bestScore) {
      bestScore = logProb;
      bestLabel = label;
    }
  }

  const vals = Object.values(scores);
  const maxVal = Math.max(...vals);
  const exps = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, Math.exp(v - maxVal)]));
  const sumExps = Object.values(exps).reduce((a, b) => a + b, 0) || 1;
  return {
    label: bestLabel,
    probability: Number((exps[bestLabel] / sumExps).toFixed(2))
  };
}

// ---------- 2. Brand Impersonation & URL / Shortener / Live TLS / DNS Analyzer ----------
const OFFICIAL_BRANDS = {
  sbi: ['sbi.co.in', 'onlinesbi.sbi', 'yonosbi.com'],
  hdfc: ['hdfcbank.com', 'hdfc.com'],
  icici: ['icicibank.com'],
  axis: ['axisbank.com'],
  paytm: ['paytm.com'],
  phonepe: ['phonepe.com'],
  gpay: ['pay.google.com', 'google.com'],
  amazon: ['amazon.in', 'amazon.com'],
  flipkart: ['flipkart.com'],
  tcs: ['tcs.com'],
  infosys: ['infosys.com'],
  indiapost: ['indiapost.gov.in'],
  uidai: ['uidai.gov.in'],
  aadhaar: ['uidai.gov.in'],
  npci: ['npci.org.in'],
  incometax: ['incometax.gov.in'],
  fedex: ['fedex.com'],
  dhl: ['dhl.com'],
  bescom: ['bescom.karnataka.gov.in', 'bescom.co.in']
};

const SUSPICIOUS_TLDS = ['.xyz', '.top', '.site', '.info', '.click', '.tk', '.ml', '.ga', '.buzz', '.club', '.work', '.cfd', '.icu', '.vip', '.win', '.bid', '.loan', '.live'];
const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'is.gd', 'cutt.ly', 'shorturl.at', 'ow.ly', 'rebrand.ly', 'tiny.cc'];
const DISPOSABLE_EMAIL_DOMAINS = new Set(['mailinator.com', 'tempmail.com', '10minutemail.com', 'guerrillamail.com', 'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com', 'dispostable.com']);

export function extractUrls(text) {
  const regex = /(https?:\/\/[^\s"'<>]+|(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s"'<>]*)?)/gi;
  const matches = String(text || '').match(regex) || [];
  return [...new Set(matches.map((u) => u.replace(/[.,;!?)]+$/, '')))].filter((u) => !/@/.test(u) || /^https?:\/\//i.test(u));
}

export function analyzeUrl(rawUrl) {
  const indicators = [];
  let riskDelta = 0;
  let normalized = rawUrl.trim();
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `http://${normalized}`;
  }

  let hostname = '';
  let protocol = 'http:';
  try {
    const parsed = new URL(normalized);
    hostname = parsed.hostname.toLowerCase();
    protocol = parsed.protocol;
  } catch {
    return {
      url: rawUrl,
      hostname: rawUrl,
      indicators: [{ label: 'Malformed URL Structure', severity: 'medium', detail: 'Link does not follow standard URL formatting.' }],
      riskDelta: 22
    };
  }

  if (protocol === 'http:' && /^https?:\/\//i.test(rawUrl)) {
    indicators.push({ label: 'Unencrypted HTTP Link', severity: 'medium', detail: `${hostname} does not use HTTPS encryption.` });
    riskDelta += 16;
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    indicators.push({ label: 'Raw IP Address URL', severity: 'high', detail: `Uses IP ${hostname} instead of a verified domain name.` });
    riskDelta += 35;
  }

  if (hostname.includes('xn--')) {
    indicators.push({ label: 'Punycode / Homograph Domain', severity: 'high', detail: 'Domain uses punycode encoding often used in lookalike phishing attacks.' });
    riskDelta += 34;
  }

  if (SUSPICIOUS_TLDS.some((tld) => hostname.endsWith(tld))) {
    indicators.push({ label: 'High-Risk Domain Extension', severity: 'high', detail: `Uses uncommon or frequently abused TLD on ${hostname}.` });
    riskDelta += 28;
  }

  if (SHORTENERS.some((s) => hostname === s || hostname.endsWith(`.${s}`))) {
    indicators.push({ label: 'Shortened / Obfuscated Link', severity: 'high', detail: `${hostname} hides the final destination URL.` });
    riskDelta += 25;
  }

  if (/(wa\.me|t\.me|whatsapp\.com\/invite|telegram\.me)/i.test(normalized)) {
    indicators.push({ label: 'Off-Platform Chat Redirect', severity: 'medium', detail: 'Redirects users to private WhatsApp/Telegram chats commonly used in task & investment scams.' });
    riskDelta += 22;
  }

  if (/(ngrok|trycloudflare|blogspot|sites\.google|weebly|wixsite|netlify\.app|vercel\.app)/i.test(hostname)) {
    indicators.push({ label: 'Free Hosting / Tunnel Subdomain', severity: 'medium', detail: `${hostname} uses free hosting or tunneling often abused for temporary phishing pages.` });
    riskDelta += 20;
  }

  if ((hostname.match(/-/g) || []).length >= 2 || hostname.split('.').length >= 4) {
    indicators.push({ label: 'Suspicious Subdomain / Hyphen Pattern', severity: 'medium', detail: `${hostname} uses multi-hyphen or deep subdomain structure.` });
    riskDelta += 18;
  }

  const homoglyphNormalized = hostname
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/5/g, 's')
    .replace(/rn/g, 'm');

  for (const [brand, officialDomains] of Object.entries(OFFICIAL_BRANDS)) {
    const isOfficial = officialDomains.some((d) => hostname === d || hostname.endsWith(`.${d}`));
    if (!isOfficial && (hostname.includes(brand) || homoglyphNormalized.includes(brand))) {
      indicators.push({
        label: `Brand Impersonation (${brand.toUpperCase()})`,
        severity: 'critical',
        detail: `Domain "${hostname}" imitates "${brand}" but is NOT an official domain (${officialDomains.join(', ')}).`
      });
      riskDelta += 45;
      break;
    }
  }

  if (/(kyc|verify|suspend|login|update-pan|wallet|reward|claim|bonus|onboarding|redeem|refund|discon)/i.test(normalized)) {
    indicators.push({ label: 'Suspicious Action Keyword in URL', severity: 'medium', detail: 'URL contains credential, billing, or claim keywords commonly used in phishing.' });
    riskDelta += 18;
  }

  return { url: rawUrl, hostname, protocol, indicators, riskDelta };
}

async function inspectTlsCertificate(hostname) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ valid: false, error: 'TLS timeout' }), 2500);
    try {
      const socket = tls.connect({ host: hostname, port: 443, servername: hostname, rejectUnauthorized: false }, () => {
        clearTimeout(timer);
        const cert = socket.getPeerCertificate();
        const authorized = socket.authorized;
        socket.end();
        if (!cert || !Object.keys(cert).length) {
          return resolve({ valid: false, error: 'No TLS certificate presented' });
        }
        resolve({
          valid: authorized,
          issuer: cert.issuer?.O || cert.issuer?.CN || 'Unknown',
          subject: cert.subject?.CN || hostname,
          validFrom: cert.valid_from,
          validTo: cert.valid_to,
          authorizationError: socket.authorizationError || null
        });
      });
      socket.on('error', (err) => {
        clearTimeout(timer);
        resolve({ valid: false, error: err.message });
      });
    } catch (err) {
      clearTimeout(timer);
      resolve({ valid: false, error: err.message });
    }
  });
}

async function traceRedirectsSafely(rawUrl) {
  const hops = [];
  let current = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  for (let i = 0; i < 4; i++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(current, { method: 'HEAD', redirect: 'manual', signal: controller.signal });
      clearTimeout(timeout);
      hops.push({ url: current, status: res.status });
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) {
        current = new URL(loc, current).toString();
      } else {
        break;
      }
    } catch {
      hops.push({ url: current, status: 'unreachable' });
      break;
    }
  }
  return hops;
}

export async function inspectDomainInfo(domainOrUrl) {
  let raw = String(domainOrUrl || '').trim();
  let hostname = raw;
  try {
    const parsed = new URL(/^https?:\/\//i.test(hostname) ? hostname : `https://${hostname}`);
    hostname = parsed.hostname.toLowerCase();
  } catch {
    hostname = hostname.toLowerCase();
  }

  const urlAnalysis = analyzeUrl(raw);
  const timeoutRace = (p, fallback) => Promise.race([p, new Promise((res) => setTimeout(() => res(fallback), 2200))]).catch(() => fallback);

  const [dnsRecords, mxRecords, txtRecords, tlsInfo, redirectHops] = await Promise.all([
    timeoutRace(dns.resolve4(hostname), []),
    timeoutRace(dns.resolveMx(hostname), []),
    timeoutRace(dns.resolveTxt(hostname), []),
    inspectTlsCertificate(hostname),
    /^https?:\/\//i.test(raw) ? traceRedirectsSafely(raw) : Promise.resolve([])
  ]);

  const spfRecord = txtRecords.flat().find((t) => /v=spf1/i.test(t)) || null;
  const dmarcRecords = await timeoutRace(dns.resolveTxt(`_dmarc.${hostname}`), []);
  const dmarcRecord = dmarcRecords.flat().find((t) => /v=DMARC1/i.test(t)) || null;

  const threatMatch = db.prepare(`SELECT * FROM threat_indicators WHERE active = 1 AND lower(value) LIKE ?`).get(`%${hostname}%`);
  return {
    hostname,
    dnsStatus: dnsRecords.length ? 'Resolved' : 'Unresolved / NXDOMAIN',
    dnsRecords,
    mxRecords: mxRecords.map((m) => m.exchange),
    spfRecord,
    dmarcRecord,
    tlsInfo,
    redirectHops,
    urlAnalysis,
    threatMatch: threatMatch || null,
    checkedAt: new Date().toISOString()
  };
}

// ---------- 3. Comprehensive Real-World Psychological & Behavioral Detector ----------
const MANIPULATION_RULES = [
  {
    tactic: 'Urgency & Deadline Pressure',
    patterns: [
      /immediately/gi, /urgent(ly)?/gi, /today\s?only/gi, /within\s?\d+\s?(hours?|hrs?|minutes?|mins?|days?)/gi,
      /before\s?\d+(:?\d{2})?\s?(pm|am)/gi, /tonight/gi, /at\s?\d+(:?\d{2})?\s?(pm|am)/gi, /last\s?chance/gi,
      /limited\s?(time|period|offer|slots?)/gi, /act\s?(fast|now)/gi, /hurry/gi, /expir(es?|ing)/gi, /right\s?now/gi,
      /ತುರ್ತು/gi, /ತಕ್ಷಣ/gi, /तुरंत/gi, /आज ही/gi
    ],
    weight: 26
  },
  {
    tactic: 'Fear / Threat / Legal Coercion',
    patterns: [
      /suspend(ed)?/gi, /block(ed)?/gi, /frozen/gi, /deactivat(e|ed)/gi, /disconnect(ed)?/gi, /power\s?(cut|supply)/gi,
      /electricity\s?(bill|board|connection|officer)/gi, /legal\s?action/gi, /arrest/gi, /warrant/gi, /police/gi,
      /cyber\s?cell/gi, /cbi\b/gi, /narcotics/gi, /trai\b/gi, /customs/gi, /penalty/gi, /held\s?at/gi,
      /illegal\s?(parcel|package|items?)/gi, /money\s?laundering/gi, /sim\s?(card)?\s?(will\s?be\s?)?block/gi,
      /failed\s?(delivery|attempt)/gi, /unpaid\s?bill/gi, /ಸ್ಥಗಿತ/gi, /बंद/gi
    ],
    weight: 30
  },
  {
    tactic: 'Greed / Financial Lure',
    patterns: [
      /(₹|rs\.?|inr)\s?\d[\d,]*/gi, /\$\s?\d[\d,]*/gi, /double\s?your\s?money/gi, /guaranteed\s?(returns?|profit|income)/gi,
      /\d{2,3}%\s?(off|profit|return|discount|bonus)/gi, /lottery/gi, /jackpot/gi, /lucky\s?(draw|winner)/gi,
      /cashback/gi, /reward\s?points?/gi, /redeem/gi, /claim\s?(your\s?)?(prize|reward|refund|bonus|gift)/gi,
      /free\s?(iphone|gift|voucher)/gi, /work\s?from\s?home/gi, /part[\s-]?time/gi, /daily\s?(income|earning|payout)/gi,
      /earn\s?(money|daily|from\s?home|\d+)/gi, /like\s?(and\s?)?(subscribe|review)/gi, /pre[\s-]?approved\s?loan/gi,
      /zero\s?cibil/gi, /itr\s?refund/gi, /tax\s?refund/gi, /ಸಂಬಳ/gi, /वेतन/gi
    ],
    weight: 28
  },
  {
    tactic: 'Trust / Authority Impersonation',
    patterns: [
      /congratulations/gi, /selected/gi, /shortlisted/gi, /official/gi, /rbi\b/gi, /npci\b/gi, /kyc\s?(department|update|pending|expired)?/gi,
      /customer\s?(care|support|desk)/gi, /hr\s?(team|manager|desk)/gi, /hiring/gi, /government/gi, /income\s?tax/gi,
      /fedex/gi, /dhl/gi, /india\s?post/gi, /bescom/gi, /msedcl/gi, /sbi\b/gi, /hdfc\b/gi, /icici\b/gi, /axis\b/gi,
      /ಆಯ್ಕೆಯಾಗಿದ್ದೀರಿ/gi, /बधाई/gi
    ],
    weight: 22
  },
  {
    tactic: 'Secrecy / Remote Control / Off-Platform Move',
    patterns: [
      /anydesk/gi, /teamviewer/gi, /quicksupport/gi, /rustdesk/gi, /screen\s?shar/gi, /do\s?not\s?(tell|call|share\s?with)/gi,
      /confidential/gi, /keep\s?secret/gi, /stay\s?on\s?(video\s?)?call/gi, /skype/gi, /contact\s?(on\s?)?(whatsapp|telegram)/gi,
      /download\s?(this\s?)?apk/gi, /\.apk\b/gi
    ],
    weight: 32
  },
  {
    tactic: 'Credential / Payment / Identity Demand',
    patterns: [
      /\botp\b/gi, /upi\s?pin/gi, /\bcvv\b/gi, /aadhaar/gi, /pan\s?card/gi, /bank\s?(details|account|passbook)/gi,
      /registration\s?fee/gi, /processing\s?fee/gi, /security\s?(deposit|fee)/gi, /redelivery\s?fee/gi,
      /pay\s?(₹|rs\.?|inr)?\s?\d+/gi, /scan\s?(this\s?)?qr/gi, /enter\s?(your\s?)?(pin|upi)/gi,
      /click\s?(the\s?)?(link|here|below)/gi, /update\s?(your\s?)?(kyc|details|address|pan|bill)/gi,
      /verify\s?(your\s?)?(account|details|identity|now)/gi, /call\s?(our\s?)?(officer|helpline|number|immediately)/gi
    ],
    weight: 32
  }
];

export function detectManipulation(text) {
  const results = [];
  const suspiciousPhrases = new Set();

  for (const rule of MANIPULATION_RULES) {
    const matched = [];
    for (const regex of rule.patterns) {
      const found = String(text || '').match(regex);
      if (found) {
        for (const f of found) {
          matched.push(f);
          suspiciousPhrases.add(f);
        }
      }
    }
    if (matched.length > 0) {
      const score = Math.min(98, 52 + matched.length * 12 + Math.round(rule.weight * 0.5));
      results.push({
        tactic: rule.tactic,
        score,
        weight: rule.weight,
        evidence: [...new Set(matched)].slice(0, 8)
      });
    }
  }

  return {
    tactics: results,
    suspiciousPhrases: [...suspiciousPhrases].slice(0, 15)
  };
}

// ---------- 4. Email Header & Email Domain Analyzer ----------
export function analyzeEmailHeaders(rawHeaderText) {
  const text = String(rawHeaderText || '');
  const spfMatch = text.match(/spf=(pass|fail|softfail|neutral|none)/i);
  const dkimMatch = text.match(/dkim=(pass|fail|none|neutral)/i);
  const dmarcMatch = text.match(/dmarc=(pass|fail|bestguesspass|none)/i);
  const fromMatch = text.match(/^From:\s*(.+)$/im);
  const returnPathMatch = text.match(/^Return-Path:\s*(.+)$/im);
  const replyToMatch = text.match(/^Reply-To:\s*(.+)$/im);

  const spf = spfMatch ? spfMatch[1].toLowerCase() : 'not_found';
  const dkim = dkimMatch ? dkimMatch[1].toLowerCase() : 'not_found';
  const dmarc = dmarcMatch ? dmarcMatch[1].toLowerCase() : 'not_found';

  const extractDomain = (line) => {
    if (!line) return '';
    const m = line.match(/@([a-zA-Z0-9.-]+)/);
    return m ? m[1].toLowerCase() : '';
  };

  const fromDomain = extractDomain(fromMatch?.[1]);
  const returnDomain = extractDomain(returnPathMatch?.[1]);
  const replyDomain = extractDomain(replyToMatch?.[1]);

  const indicators = [];
  let riskDelta = 0;

  if (spf === 'fail' || spf === 'softfail') {
    indicators.push({ label: `SPF Check ${spf.toUpperCase()}`, severity: 'high', detail: 'Sender server is not authorized by the claimed domain.' });
    riskDelta += 30;
  }
  if (dkim === 'fail') {
    indicators.push({ label: 'DKIM Signature Failed', severity: 'high', detail: 'Email cryptographic signature failed verification.' });
    riskDelta += 25;
  }
  if (dmarc === 'fail') {
    indicators.push({ label: 'DMARC Policy Failed', severity: 'critical', detail: 'Domain alignment check failed — strong spoofing indicator.' });
    riskDelta += 32;
  }
  if (fromDomain && replyDomain && fromDomain !== replyDomain) {
    indicators.push({ label: 'From vs Reply-To Domain Mismatch', severity: 'high', detail: `From domain (${fromDomain}) differs from Reply-To (${replyDomain}).` });
    riskDelta += 26;
  }
  if (fromDomain && returnDomain && fromDomain !== returnDomain) {
    indicators.push({ label: 'From vs Return-Path Mismatch', severity: 'medium', detail: `Return-Path (${returnDomain}) does not match sender (${fromDomain}).` });
    riskDelta += 18;
  }

  return { spf, dkim, dmarc, fromDomain, returnDomain, replyDomain, indicators, riskDelta };
}

// ---------- 5. Magic-Byte File Inspection (Never Executes Files) ----------
function inspectFileMagicBytes(buffer, fileName) {
  const indicators = [];
  let riskDelta = 0;
  const hex = buffer.subarray(0, 12).toString('hex').toUpperCase();
  const textHead = buffer.subarray(0, 256).toString('utf8');
  const lowerName = String(fileName || '').toLowerCase();

  if (hex.startsWith('4D5A')) {
    indicators.push({ label: 'Windows Executable Binary (MZ Header)', severity: 'critical', detail: 'Magic bytes confirm a Windows PE executable/DLL (.exe/.scr) regardless of file extension.' });
    riskDelta += 65;
  } else if (hex.startsWith('7F454C46')) {
    indicators.push({ label: 'Linux ELF Executable Binary', severity: 'critical', detail: 'Magic bytes indicate a compiled binary executable.' });
    riskDelta += 60;
  } else if (hex.startsWith('504B0304') && /\.(apk|jar)$/i.test(lowerName)) {
    indicators.push({ label: 'Android APK / Java Archive Package', severity: 'critical', detail: 'APK files shared over WhatsApp/SMS are a primary vector for banking trojans and SMS stealers.' });
    riskDelta += 65;
  } else if (/<script|powershell|wscript|eval\(/i.test(textHead) || /\.(bat|cmd|vbs|ps1|js|hta)$/i.test(lowerName)) {
    indicators.push({ label: 'Executable Script Payload Detected', severity: 'critical', detail: 'Contains script/command execution instructions.' });
    riskDelta += 58;
  } else if (/\.(zip|rar|7z)$/i.test(lowerName)) {
    indicators.push({ label: 'Compressed Archive Attachment', severity: 'medium', detail: 'Archives can conceal malware; verify sender before extracting.' });
    riskDelta += 25;
  }

  return { hexHeader: hex.slice(0, 16), indicators, riskDelta };
}

// ---------- 6. Similarity Matching ----------
function trigrams(str) {
  const s = `  ${String(str || '').toLowerCase().replace(/\s+/g, ' ')}  `;
  const set = new Set();
  for (let i = 0; i < s.length - 2; i++) set.add(s.slice(i, i + 3));
  return set;
}

function jaccard(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let inter = 0;
  for (const item of setA) if (setB.has(item)) inter += 1;
  return inter / (setA.size + setB.size - inter);
}

const KNOWN_SCAM_TEMPLATES = [
  { name: 'Bank Account / KYC Suspension Phishing', category: 'Banking / KYC Phishing', text: 'dear customer your bank account will be suspended today verify kyc pan card immediately link' },
  { name: 'Electricity Bill Disconnection Scam', category: 'Utility / Electricity Scam', text: 'your electricity power connection will be disconnected tonight bill not updated call officer mobile' },
  { name: 'Upfront Fee Remote / Part-Time Job Fraud', category: 'Fake Job Recruitment', text: 'congratulations selected work from home part time daily income salary pay registration fee send aadhaar' },
  { name: 'Digital Arrest / Customs / Police Extortion', category: 'Digital Arrest / Impersonation', text: 'illegal parcel fedex customs trai sim blocked aadhaar misused police cbi stay on video call' },
  { name: 'UPI QR Receive-Money Trick', category: 'UPI / Payment Fraud', text: 'scan this qr code and enter your upi pin to receive payment cashback refund' },
  { name: 'Telegram Crypto / Investment Doubling', category: 'Fake Investment', text: 'guaranteed profit crypto investment double your money deposit upi telegram trading group' },
  { name: 'Reward Points / Prize Redemption Phishing', category: 'Banking / KYC Phishing', text: 'your reward points worth rs expiring today click link to redeem gift prize' },
  { name: 'Fake Customer Support Remote Access', category: 'Customer Care / Tech Support', text: 'install anydesk teamviewer customer care refund verification otp' }
];

export function findSimilarScams(text) {
  const inputTri = trigrams(text);
  const matches = [];
  for (const tpl of KNOWN_SCAM_TEMPLATES) {
    const sim = jaccard(inputTri, trigrams(tpl.text));
    if (sim >= 0.12) {
      matches.push({ template: tpl.name, category: tpl.category, similarity: Number(Math.min(0.96, sim * 2.15).toFixed(2)) });
    }
  }
  return matches.sort((a, b) => b.similarity - a.similarity).slice(0, 3);
}

// ---------- 7. OCR & QR Extraction (Supports 100% Offline Local Tessdata) ----------
export async function extractTextFromImageBuffer(buffer) {
  const hasLocalModel = fs.existsSync(path.join(localTessdataDir, 'eng.traineddata.gz'));
  const opts = hasLocalModel
    ? {
        langPath: localTessdataDir,
        cacheMethod: 'none',
        ...(process.env.VERCEL ? { cachePath: '/tmp/tesscache' } : {}),
        logger: () => {}
      }
    : { ...(process.env.VERCEL ? { cachePath: '/tmp/tesscache' } : {}), logger: () => {} };
  const result = await Tesseract.recognize(buffer, 'eng', opts);
  return (result?.data?.text || '').trim();
}

export async function decodeQrFromImageBuffer(buffer) {
  const image = await Jimp.read(buffer);
  const { data, width, height } = image.bitmap;
  const code = jsQR(new Uint8ClampedArray(data), width, height);
  return code ? code.data : null;
}

// ---------- 8. Multilingual Explanations ----------
function buildExplanations({ riskLevel, category, indicators, tactics, language }) {
  const topInd = indicators.slice(0, 3).map((i) => i.label).join(', ') || 'no major threat markers';
  const topTac = tactics.slice(0, 2).map((t) => t.tactic).join(' & ') || 'none';

  const explanation_en =
    riskLevel === 'High Risk'
      ? `High-risk ${category} indicators detected (${topInd}). The content applies psychological pressure (${topTac}) to push quick action, payments, calls, or sensitive data sharing.`
      : riskLevel === 'Suspicious'
      ? `Suspicious indicators linked to ${category} were detected (${topInd}). Do not click links, call unknown mobile numbers, or pay before verifying through official channels.`
      : `No scam patterns, suspicious links, or psychological manipulation cues were detected. Still, always verify payment requests independently.`;

  const explanation_kn =
    riskLevel === 'High Risk'
      ? `ಇದರಲ್ಲಿ ಅಪಾಯಕಾರಿ "${category}" ವಂಚನೆಯ ಲಕ್ಷಣಗಳು ಕಂಡುಬಂದಿವೆ (${topInd}). ತಕ್ಷಣ ಹಣ ಪಾವತಿ, ಕರೆ, OTP ಅಥವಾ ವೈಯಕ್ತಿಕ ಮಾಹಿತಿ ಹಂಚಿಕೊಳ್ಳುವಂತೆ ಒತ್ತಡ ಹೇರಲಾಗುತ್ತಿದೆ (${topTac}). ದಯವಿಟ್ಟು ಪ್ರತಿಕ್ರಿಯಿಸಬೇಡಿ.`
      : riskLevel === 'Suspicious'
      ? `ಈ ವಿಷಯದಲ್ಲಿ "${category}" ಗೆ ಸಂಬಂಧಿಸಿದ ಅನುಮಾನಾಸ್ಪದ ಅಂಶಗಳು ಕಂಡುಬಂದಿವೆ (${topInd}). ಲಿಂಕ್ ಕ್ಲಿಕ್ ಮಾಡುವ ಅಥವಾ ಹಣ ಕಳುಹಿಸುವ ಮೊದಲು ಅಧಿಕೃತ ಮೂಲದಿಂದ ಪರಿಶೀಲಿಸಿ.`
      : `ಯಾವುದೇ ಪ್ರಮುಖ ವಂಚನೆ ಅಥವಾ ಒತ್ತಡದ ಲಕ್ಷಣಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಆದರೂ ಅಪರಿಚಿತ ಲಿಂಕ್ ಅಥವಾ ಹಣದ ಬೇಡಿಕೆಗಳನ್ನು ಅಧಿಕೃತ ಆ್ಯಪ್‌ನಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.`;

  const explanation_hi =
    riskLevel === 'High Risk'
      ? `इसमें "${category}" धोखाधड़ी के उच्च-जोखिम संकेत मिले हैं (${topInd})। यह सामग्री मानसिक दबाव (${topTac}) डालकर तुरंत भुगतान, कॉल, OTP या निजी जानकारी मांग रही है। कृपया कोई कार्रवाई न करें।`
      : riskLevel === 'Suspicious'
      ? `इस सामग्री में "${category}" से जुड़े संदिग्ध संकेत पाए गए हैं (${topInd})। क्लिक करने, कॉल करने या भुगतान करने से पहले आधिकारिक स्रोत से जांच अवश्य करें।`
      : `धोखाधड़ी या मानसिक दबाव के कोई बड़े संकेत नहीं मिले हैं। फिर भी किसी भी अनजान लिंक या भुगतान अनुरोध को आधिकारिक ऐप से जांचें।`;

  return { explanation_en, explanation_kn, explanation_hi, primaryLanguage: language || 'en' };
}

function buildRecommendedActions(riskLevel, category, inputType) {
  if (riskLevel === 'Safe') {
    return [
      'No threat signals detected, but verify unexpected requests inside your official app.',
      'Never share OTP, UPI PIN, or passwords with anyone.'
    ];
  }
  const actions = [
    'Do NOT click unverified links, scan unknown QR codes, or enter your UPI PIN/OTP.',
    'Do NOT call personal 10-digit mobile numbers listed in urgent alerts; look up official support numbers independently.'
  ];
  if (category.includes('Banking') || category.includes('UPI') || category.includes('Utility')) {
    actions.push('Check your account or utility bill status directly inside the official provider app.');
  } else if (category.includes('Job')) {
    actions.push('Never pay registration, training, or task deposits; verify openings on official career portals.');
  } else if (category.includes('Digital Arrest')) {
    actions.push('Police/CBI/TRAI never conduct arrests or demand money over WhatsApp or Skype video calls. Disconnect immediately.');
  } else if (category.includes('Customer Care')) {
    actions.push('Never install AnyDesk, TeamViewer, or APK files sent by unknown callers.');
  }
  if (inputType === 'file') {
    actions.push('Do not open or execute this file on your device.');
  }
  if (riskLevel === 'High Risk') {
    actions.push('If money or credentials were shared, open Emergency Help immediately and call 1930 (India Cybercrime Helpline).');
  }
  return actions;
}

// ---------- 9. Unified Real-World Analysis Engine ----------
export async function runUnifiedAnalysis({
  userId = null,
  inputType = 'text',
  content = '',
  language = 'en',
  privacyFirst = true,
  metadata = {}
}) {
  const start = Date.now();
  const rawContent = String(content || '').trim();
  const safeContent = privacyFirst ? redactSensitiveData(rawContent) : rawContent;

  const indicators = [];
  let score = 5;

  // A. URL / Domain checks
  const urls = inputType === 'url' ? [rawContent] : extractUrls(rawContent);
  for (const u of urls.slice(0, 5)) {
    const urlRes = analyzeUrl(u);
    score += urlRes.riskDelta;
    indicators.push(...urlRes.indicators);
  }

  // B. Email domain & disposable address check
  const emailsInText = rawContent.match(/\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g) || [];
  for (const em of emailsInText.slice(0, 3)) {
    const dom = em.split('@')[1].toLowerCase();
    if (DISPOSABLE_EMAIL_DOMAINS.has(dom)) {
      indicators.push({ label: 'Disposable / Temporary Email Domain', severity: 'high', detail: `${dom} is a known temporary throwaway email provider.` });
      score += 30;
    } else if (/gmail\.com|yahoo\.com|outlook\.com|hotmail\.com/i.test(dom) && /(bank|sbi|hdfc|hr|official|govt|customs|support|kyc)/i.test(rawContent)) {
      indicators.push({ label: 'Free Webmail Claiming Official Authority', severity: 'high', detail: `Message claims official/corporate authority while using free email (${dom}).` });
      score += 28;
    }
  }

  // C. Threat Intelligence database match
  const activeThreats = db.prepare('SELECT * FROM threat_indicators WHERE active = 1').all();
  const lowerRaw = rawContent.toLowerCase();
  for (const t of activeThreats) {
    if (lowerRaw.includes(t.value.toLowerCase())) {
      indicators.push({
        label: `Matched Threat Intel (${t.indicator_type.toUpperCase()})`,
        severity: t.severity === 'critical' ? 'critical' : 'high',
        detail: `${t.value} — ${t.description} [${t.source}]`
      });
      score += t.severity === 'critical' ? 42 : 30;
    }
  }

  // D. Community Verified Alerts & Reports check
  const communityHit = db
    .prepare(`SELECT indicator_value, category, status, report_count FROM community_reports WHERE lower(?) LIKE '%' || lower(indicator_value) || '%' LIMIT 2`)
    .all(rawContent);
  for (const hit of communityHit) {
    indicators.push({
      label: hit.status === 'verified' ? 'Verified Community Threat Report' : 'Unverified Community Reports Exist',
      severity: hit.status === 'verified' ? 'high' : 'medium',
      detail: `Indicator "${hit.indicator_value}" has ${hit.report_count} community report(s) (${hit.status}).`
    });
    score += hit.status === 'verified' ? 28 : 16;
  }

  // E. Mobile number embedded in urgent / institutional claim
  const hasIndianMobile = /(?:\+?91[\s-]?)?[6-9]\d{9}\b/.test(rawContent);
  if (hasIndianMobile && /(bank|kyc|electricity|power|disconnect|officer|parcel|customs|trai|police|refund|support|hr|job|loan|urgent|immediately)/i.test(rawContent)) {
    indicators.push({
      label: 'Personal Mobile Number in Institutional Alert',
      severity: 'high',
      detail: 'Urges contacting a 10-digit personal mobile number for an official bank, utility, courier, or government matter.'
    });
    score += 32;
  }

  if (inputType === 'phone') {
    const cleanPhone = rawContent.replace(/[\s()-]/g, '');
    if (!/^\+?\d{7,15}/.test(cleanPhone)) {
      indicators.push({ label: 'Invalid Phone Number Format', severity: 'medium', detail: 'Input does not match standard telecom numbering.' });
      score += 18;
    }
    if (/^\+?91(140|160)/.test(cleanPhone)) {
      indicators.push({ label: 'Telemarketer / Bulk Service Prefix', severity: 'medium', detail: '140/160 series prefix indicates commercial/promotional routing.' });
      score += 18;
    }
  }

  // F. Email Header SPF/DKIM/DMARC checks
  let headerResult = null;
  if (inputType === 'email_header' || /spf=|dkim=|dmarc=|return-path:/i.test(rawContent)) {
    headerResult = analyzeEmailHeaders(rawContent);
    indicators.push(...headerResult.indicators);
    score += headerResult.riskDelta;
  }

  // G. UPI QR / Payment Intent check
  if (/upi:\/\/pay/i.test(rawContent)) {
    const isVerifiedMerchant = /(amazon|flipkart|zomato|swiggy|irctc|airtel|jio)/i.test(rawContent);
    indicators.push({
      label: 'UPI Payment Intent Detected in QR/Link',
      severity: isVerifiedMerchant ? 'medium' : 'high',
      detail: 'Contains a direct UPI debit URI. Remember: scanning a QR pays money OUT, never receives money.'
    });
    score += isVerifiedMerchant ? 18 : 34;
  }

  // H. Safe File Metadata + Magic Byte check (never executes uploaded file)
  if (inputType === 'file' && metadata.magicCheck) {
    indicators.push(...metadata.magicCheck.indicators);
    score += metadata.magicCheck.riskDelta;
  }

  // I. Psychological Manipulation & NLP Phrase Detection
  const manip = detectManipulation(rawContent);
  for (const t of manip.tactics) {
    score += Math.round(t.weight * 0.72);
    indicators.push({
      label: `Psychological Manipulation: ${t.tactic}`,
      severity: t.score >= 78 ? 'high' : 'medium',
      detail: `Matched phrases: ${t.evidence.join(', ')}`
    });
  }

  // J. ML Naive Bayes Scam Category Classifier
  const nb = classifyWithNaiveBayes(rawContent);
  if (nb.label !== 'Legitimate Notification' && nb.probability >= 0.42) {
    score += Math.round(nb.probability * 26);
  }

  // K. Scam Similarity Detection
  const similarityMatches = findSimilarScams(rawContent);
  if (similarityMatches.length > 0 && similarityMatches[0].similarity >= 0.35) {
    score += 18;
    indicators.push({
      label: 'Matches Known Fraud Script Pattern',
      severity: 'high',
      detail: `Structurally similar (${Math.round(similarityMatches[0].similarity * 100)}%) to "${similarityMatches[0].template}".`
    });
  }

  // Ensure real scam signals never accidentally score as Safe
  if (manip.tactics.length >= 2) {
    score = Math.max(score, 54);
  } else if (manip.tactics.length === 1 || indicators.some((i) => i.severity === 'high' || i.severity === 'critical')) {
    score = Math.max(score, 32);
  } else if (nb.label !== 'Legitimate Notification' && nb.probability >= 0.55) {
    score = Math.max(score, 26);
  }

  const riskScore = Math.max(4, Math.min(98, score));
  let riskLevel = 'Safe';
  if (riskScore >= 50) riskLevel = 'High Risk';
  else if (riskScore >= 20) riskLevel = 'Suspicious';

  let scamCategory = nb.label;
  if (inputType === 'job') scamCategory = 'Fake Job Recruitment';
  else if (inputType === 'investment') scamCategory = 'Fake Investment';
  else if (inputType === 'shopping' || inputType === 'seller') scamCategory = 'Online Shopping Scam';
  else if (inputType === 'voice') scamCategory = 'Voice / Deepfake Impersonation Risk';
  else if (riskLevel === 'Safe' && indicators.length === 0) scamCategory = 'Legitimate / Low-Risk Content';
  else if (similarityMatches.length > 0 && nb.label === 'Legitimate Notification') {
    scamCategory = similarityMatches[0].category;
  }

  const indicatorCount = indicators.length;
  const confidenceLabel =
    indicatorCount >= 4
      ? `Strong Evidence (${indicatorCount} Independent Indicators)`
      : indicatorCount >= 2
      ? `Moderate Evidence (${indicatorCount} Indicators Detected)`
      : indicatorCount === 1
      ? 'Caution Warranted (1 Indicator Detected)'
      : 'No Threat Indicators Triggered';

  const confidenceSummary =
    indicatorCount >= 3
      ? 'Multiple independent detection layers (rules, manipulation analysis, and threat intelligence/ML) agree on this risk.'
      : indicatorCount >= 1
      ? 'At least one fraud signal matched; verify independently through official channels before acting.'
      : 'Checked against URL patterns, threat rules, ML classification, and psychological manipulation signals with no alerts.';

  const explanations = buildExplanations({
    riskLevel,
    category: scamCategory,
    indicators,
    tactics: manip.tactics,
    language
  });
  const recommendedActions = buildRecommendedActions(riskLevel, scamCategory, inputType);

  const latencyMs = Date.now() - start;
  const scanId = `scn-${crypto.randomUUID().slice(0, 8)}`;
  const resultId = `res-${crypto.randomUUID().slice(0, 8)}`;

  db.prepare(`
    INSERT INTO scans (id, user_id, input_type, raw_content, redacted_content, language, privacy_redacted, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    scanId,
    userId,
    inputType,
    privacyFirst ? safeContent : rawContent,
    safeContent,
    language,
    privacyFirst ? 1 : 0,
    JSON.stringify({ ...metadata, urlsDetected: urls, headerResult })
  );

  db.prepare(`
    INSERT INTO scan_results (
      id, scan_id, risk_level, risk_score, scam_category, confidence_label, confidence_summary,
      manipulation_tactics, suspicious_phrases, indicators, similarity_matches,
      explanation_en, explanation_kn, explanation_hi, recommended_actions, ai_metrics
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    resultId,
    scanId,
    riskLevel,
    riskScore,
    scamCategory,
    confidenceLabel,
    confidenceSummary,
    JSON.stringify(manip.tactics),
    JSON.stringify(manip.suspiciousPhrases),
    JSON.stringify(indicators),
    JSON.stringify(similarityMatches),
    explanations.explanation_en,
    explanations.explanation_kn,
    explanations.explanation_hi,
    JSON.stringify(recommendedActions),
    JSON.stringify({
      mlCategory: nb.label,
      mlRawScore: nb.probability,
      indicatorCount,
      latencyMs,
      headerAnalysis: headerResult
    })
  );

  if (riskLevel === 'High Risk' && userId) {
    const user = db.prepare('SELECT name, family_group_id FROM users WHERE id = ?').get(userId);
    if (user?.family_group_id) {
      const group = db.prepare('SELECT share_high_risk_alerts FROM family_groups WHERE id = ?').get(user.family_group_id);
      if (group?.share_high_risk_alerts) {
        const members = db.prepare('SELECT id FROM users WHERE family_group_id = ? AND id != ?').all(user.family_group_id, userId);
        const insNotif = db.prepare(`INSERT INTO notifications (id, user_id, type, title, message) VALUES (?, ?, 'family_alert', ?, ?)`);
        for (const m of members) {
          insNotif.run(
            `not-${crypto.randomUUID().slice(0, 8)}`,
            m.id,
            `Family Shield Alert: ${scamCategory}`,
            `${user.name} scanned a High Risk ${inputType.toUpperCase()} item (${scamCategory}). Stay cautious of similar messages.`
          );
        }
      }
    }
  }

  return {
    scanId,
    resultId,
    inputType,
    redactedContent: safeContent,
    privacyRedacted: privacyFirst,
    language,
    riskLevel,
    riskScore,
    scamCategory,
    confidenceLabel,
    confidenceSummary,
    manipulationTactics: manip.tactics,
    suspiciousPhrases: manip.suspiciousPhrases,
    indicators,
    similarityMatches,
    explanation: {
      en: explanations.explanation_en,
      kn: explanations.explanation_kn,
      hi: explanations.explanation_hi
    },
    recommendedActions,
    headerAnalysis: headerResult,
    urlsDetected: urls,
    latencyMs,
    createdAt: new Date().toISOString()
  };
}

export { inspectFileMagicBytes };

// ---------- 10. Scam Journey Reconstruction ----------
export function analyzeConversationJourney({ userId = null, title = 'Suspicious Conversation Analysis', messages = [], language = 'en' }) {
  const cleanMessages = messages
    .map((m, idx) => ({
      sender: m.sender || 'Contact',
      text: redactSensitiveData(String(m.text || '').trim()),
      step: idx + 1
    }))
    .filter((m) => m.text.length > 0);

  const stages = [];
  const tacticTotals = { Trust: 0, Greed: 0, Urgency: 0, Fear: 0, PaymentRisk: 0, IdentityRisk: 0 };

  for (const msg of cleanMessages) {
    const t = msg.text.toLowerCase();
    let stage = 'Context / Initial Contact';
    let tactic = 'Neutral';
    let severity = 'low';

    if (/(aadhaar|pan\s?card|bank\s?(details|account|passbook)|otp|upi\s?pin|cvv|password)/i.test(t)) {
      stage = 'Personal Information Request';
      tactic = 'Identity / Credential Harvesting';
      severity = 'critical';
      tacticTotals.IdentityRisk = Math.max(tacticTotals.IdentityRisk, 95);
    } else if (/(pay|fee|deposit|registration|transfer|upi|qr|(₹|rs\.?)\s?\d+.*(fee|deposit|send)|send\s?(₹|rs\.?))/i.test(t)) {
      stage = 'Payment Request';
      tactic = 'Upfront Fee / Financial Extraction';
      severity = 'critical';
      tacticTotals.PaymentRisk = Math.max(tacticTotals.PaymentRisk, 92);
    } else if (/(anydesk|teamviewer|screen\s?share|install.*app|apk)/i.test(t)) {
      stage = 'Device Compromise Attempt';
      tactic = 'Remote Access / Isolation';
      severity = 'critical';
      tacticTotals.IdentityRisk = Math.max(tacticTotals.IdentityRisk, 90);
    } else if (/(urgent|immediately|suspended|blocked|disconnected|within|today|before \d|last chance|arrest|police|cbi|trai)/i.test(t)) {
      stage = 'Urgency / Fear Escalation';
      tactic = 'Urgency & Fear Pressure';
      severity = 'high';
      tacticTotals.Urgency = Math.max(tacticTotals.Urgency, 86);
      tacticTotals.Fear = Math.max(tacticTotals.Fear, 80);
    } else if (/(salary|45,000|(₹|rs\.?)\s?\d{3,}|double|profit|guaranteed|cashback|won|prize|offer|discount|daily\s?income)/i.test(t)) {
      stage = 'Attractive Offer';
      tactic = 'Greed / Financial Lure';
      severity = 'high';
      tacticTotals.Greed = Math.max(tacticTotals.Greed, 88);
    } else if (/(congratulations|selected|shortlisted|hr|official|manager|customer care|hello|dear)/i.test(t)) {
      stage = 'Trust Building';
      tactic = 'Trust / Authority Framing';
      severity = 'medium';
      tacticTotals.Trust = Math.max(tacticTotals.Trust, 76);
    }

    stages.push({
      step: msg.step,
      sender: msg.sender,
      stage,
      message: msg.text,
      tactic,
      severity
    });
  }

  const combinedText = cleanMessages.map((m) => m.text).join(' ');
  const nb = classifyWithNaiveBayes(combinedText);
  const criticalCount = stages.filter((s) => s.severity === 'critical').length;
  const highCount = stages.filter((s) => s.severity === 'high').length;

  let overallRisk = 'Safe';
  if (criticalCount >= 1 || highCount >= 2) overallRisk = 'High Risk';
  else if (highCount >= 1 || stages.some((s) => s.severity === 'medium')) overallRisk = 'Suspicious';

  const stageNames = stages.map((s) => s.stage).join(' → ');
  const conclusion_en =
    overallRisk === 'High Risk'
      ? `The conversation shows a clear ${stages.length}-step ${nb.label} escalation (${stageNames}), including pressure for payments or sensitive identity credentials.`
      : overallRisk === 'Suspicious'
      ? `The conversation shows early social-engineering cues (${stageNames}). Pause and verify before sharing personal information or money.`
      : `No clear multi-stage scam progression was detected in this conversation.`;

  const conclusion_kn =
    overallRisk === 'High Risk'
      ? `ಈ ಸಂಭಾಷಣೆಯಲ್ಲಿ ${stages.length} ಹಂತಗಳ "${nb.label}" ವಂಚನೆಯ ಸ್ಪಷ್ಟ ಕ್ರಮ ಕಂಡುಬಂದಿದೆ (${stageNames}). ಹಣ ಪಾವತಿ ಅಥವಾ ಆಧಾರ್/OTP ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`
      : `ಈ ಸಂಭಾಷಣೆಯಲ್ಲಿ ಪ್ರಾಥಮಿಕ ಎಚ್ಚರಿಕೆಯ ಸಂಕೇತಗಳಿವೆ. ಹಣ ಅಥವಾ ವೈಯಕ್ತಿಕ ವಿವರ ನೀಡುವ ಮೊದಲು ಅಧಿಕೃತವಾಗಿ ಪರಿಶೀಲಿಸಿ.`;

  const conclusion_hi =
    overallRisk === 'High Risk'
      ? `इस बातचीत में ${stages.length}-चरणीय "${nb.label}" घोटाले की स्पष्ट श्रृंखला दिखाई देती है (${stageNames}), जिसमें पैसे या निजी पहचान विवरण की मांग शामिल है।`
      : `इस बातचीत में प्रारंभिक सामाजिक-इंजीनियरिंग संकेत हैं। पैसे या व्यक्तिगत जानकारी साझा करने से पहले जांच करें।`;

  const convId = `conv-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO scam_conversations (id, user_id, title, messages_json, stages_json, manipulation_summary, overall_risk, scam_category, conclusion_en, conclusion_kn, conclusion_hi)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    convId,
    userId,
    title,
    JSON.stringify(cleanMessages),
    JSON.stringify(stages),
    JSON.stringify(tacticTotals),
    overallRisk,
    nb.label,
    conclusion_en,
    conclusion_kn,
    conclusion_hi
  );

  return {
    id: convId,
    title,
    stages,
    manipulationSummary: tacticTotals,
    overallRisk,
    scamCategory: nb.label,
    conclusion: { en: conclusion_en, kn: conclusion_kn, hi: conclusion_hi },
    language
  };
}

// ---------- 11. Context-Aware AI Safety Assistant ----------
export function answerSafetyQuestion({ question, language = 'en', userId = null }) {
  const q = String(question || '').trim().toLowerCase();
  let recentScanNote = '';
  if (userId) {
    const lastScan = db
      .prepare(`SELECT sr.scam_category, sr.risk_level FROM scans s JOIN scan_results sr ON sr.scan_id = s.id WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 1`)
      .get(userId);
    if (lastScan) {
      recentScanNote = ` (Context: Your latest scan was rated ${lastScan.risk_level} under ${lastScan.scam_category}.)`;
    }
  }

  let reply = '';
  if (/(otp|pin|cvv|password)/i.test(q)) {
    reply =
      'Never share an OTP, UPI PIN, CVV, or banking password with anyone—even if the caller claims to be from your bank, police, or customer support. If you already shared an OTP, freeze your card/account via your official bank app immediately and call 1930.';
  } else if (/(qr|upi|pay|refund|collect)/i.test(q)) {
    reply =
      'Rule #1 for UPI safety: You NEVER scan a QR code or enter your UPI PIN to RECEIVE money. A QR scan or UPI PIN only authorizes money leaving your account.';
  } else if (/(electricity|power|disconnect|bill|bescom|msedcl)/i.test(q)) {
    reply =
      'Electricity boards NEVER disconnect power overnight via SMS asking you to call a 10-digit mobile number or install an app. Verify your bill directly in your official discom portal.';
  } else if (/(arrest|police|cbi|trai|customs|parcel|fedex)/i.test(q)) {
    reply =
      'This is the "Digital Arrest" scam. Indian police, CBI, Customs, and TRAI NEVER conduct interrogations or demand money over WhatsApp or Skype video calls. Hang up immediately and report at 1930.';
  } else if (/(job|salary|registration|aadhaar|offer|task|youtube|telegram)/i.test(q)) {
    reply =
      'Legitimate companies never charge registration or task deposits, and never recruit via WhatsApp/Telegram offering ₹3,000–₹8,000/day for liking videos or writing reviews.';
  } else if (/(deepfake|voice|video|ai|clone)/i.test(q)) {
    reply =
      'AI voice cloning can mimic familiar voices from short audio clips. Always hang up and call your relative/friend directly on their verified phone number before sending money.';
  } else if (/(scammed|lost money|hacked|clicked|anydesk)/i.test(q)) {
    reply =
      'Act fast in Emergency Help: (1) Disconnect Wi-Fi/data if AnyDesk/unknown APK was installed; (2) Call your bank to freeze accounts/UPI; (3) Call 1930 and file at cybercrime.gov.in; (4) Keep UTR numbers and screenshots.';
  } else {
    const manip = detectManipulation(question);
    const urls = extractUrls(question);
    if (manip.tactics.length > 0 || urls.length > 0) {
      const tacticsStr = manip.tactics.map((t) => t.tactic).join(', ') || 'URL inspection needed';
      reply = `Warning signals detected in your text (${tacticsStr}). Paste the full message or link into the Unified Smart Scanner for a complete multi-layer risk breakdown before taking any action.`;
    } else {
      reply =
        'Ask me about any suspicious SMS, WhatsApp message, electricity/courier alert, UPI QR request, job offer, or emergency fraud recovery step.';
    }
  }

  if (language === 'kn') {
    reply += '\n\n[ಕನ್ನಡ ಸಲಹೆ]: ಅನುಮಾನಾಸ್ಪದ ಲಿಂಕ್, OTP ಅಥವಾ UPI PIN ಅನ್ನು ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ವಂಚನೆಯಾದರೆ ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ.';
  } else if (language === 'hi') {
    reply += '\n\n[हिंदी सलाह]: किसी के भी साथ संदिग्ध लिंक, OTP या UPI PIN साझा न करें। धोखाधड़ी होने पर तुरंत 1930 पर कॉल करें।';
  }

  return { reply: reply + recentScanNote, timestamp: new Date().toISOString() };
}
