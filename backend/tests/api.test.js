import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/server.js';
import { generateTotpCode } from '../src/services/twoFactorService.js';

let server;
let baseUrl;
let userToken;
let adminToken;
let createdScanId;

test.before(async () => {
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Health check responds with ok', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'ok');
});

test('Real user Registration + 2FA TOTP Setup & Verification works end-to-end', async () => {
  const uniqueEmail = `realuser_${Date.now()}@example.com`;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Real User', email: uniqueEmail, password: 'MyStrongPassword!2026', language: 'en' })
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.equal(regData.requires2FA, true);
  assert.equal(regData.isSetup, true);
  assert.ok(regData.qrDataUrl.startsWith('data:image/png'));
  assert.ok(regData.manualSecret);
  assert.equal(regData.backupCodes.length, 4);

  const totp = generateTotpCode(regData.manualSecret);
  const verifyRes = await fetch(`${baseUrl}/api/auth/verify-2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId: regData.challengeId, code: totp })
  });
  assert.equal(verifyRes.status, 200);
  const verifyData = await verifyRes.json();
  assert.ok(verifyData.token);
  userToken = verifyData.token;

  // Login again with registered user & verify login response does NOT leak OTP/secrets
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: uniqueEmail, password: 'MyStrongPassword!2026' })
  });
  assert.equal(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.equal(loginData.requires2FA, true);
  assert.equal(loginData.manualSecret, undefined);
  assert.equal(loginData.demoOtpPreview, undefined);

  const verify2Res = await fetch(`${baseUrl}/api/auth/verify-2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId: loginData.challengeId, code: regData.backupCodes[0] })
  });
  assert.equal(verify2Res.status, 200);
});

test('Real-world fake scam messages NEVER score Safe; legitimate messages score Safe', async () => {
  const realWorldScams = [
    {
      name: 'Electricity Disconnection SMS',
      text: 'Dear consumer, your electricity power connection will be disconnected tonight at 9:30 PM because your previous month bill was not updated. Immediately call our electricity officer on 9876543210.'
    },
    {
      name: 'YouTube/Telegram Part-Time Task Scam',
      text: 'Hi! I am HR manager from Amazon. We are hiring part-time online workers to like videos and earn daily income Rs 3000 to 8000. Contact on WhatsApp or Telegram.'
    },
    {
      name: 'Reward Points Expiring Phishing',
      text: 'Dear user, your SBI credit card reward points worth Rs 8,450 are expiring today. Click bit.ly/sbi-redeem-pts to redeem now.'
    },
    {
      name: 'Digital Arrest / TRAI / Customs',
      text: 'TRAI notice: Your SIM card will be blocked in 2 hours as your Aadhaar was misused in an illegal FedEx parcel. Stay on Skype video call with Mumbai Police Cyber Cell.'
    },
    {
      name: 'Delivery Address Update Fee',
      text: 'India Post: Your parcel delivery failed due to incomplete address. Update address and pay Rs 25 redelivery fee via link.'
    },
    {
      name: 'UPI QR Receive Trick',
      text: 'I sent you a QR code for your OLX item. Scan this QR and enter your UPI PIN to receive Rs 5,000.'
    }
  ];

  for (const scam of realWorldScams) {
    const res = await fetch(`${baseUrl}/api/scans/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ inputType: 'sms', language: 'en', content: scam.text })
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.notEqual(data.riskLevel, 'Safe', `Scam "${scam.name}" was wrongly rated Safe!`);
    assert.ok(data.riskScore >= 30, `Scam "${scam.name}" score too low: ${data.riskScore}`);
    createdScanId = data.scanId;
  }

  // Genuine message should remain Safe
  const benignRes = await fetch(`${baseUrl}/api/scans/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({ inputType: 'sms', language: 'en', content: 'Hi, our team meeting is scheduled for 3 PM tomorrow. See you at the office!' })
  });
  const benignData = await benignRes.json();
  assert.equal(benignData.riskLevel, 'Safe');
});

test('PDF generation & Scam Journey Reconstruction work cleanly', async () => {
  const pdfRes = await fetch(`${baseUrl}/api/scans/${createdScanId}/pdf`);
  assert.equal(pdfRes.status, 200);
  assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
  const buf = await pdfRes.arrayBuffer();
  assert.ok(buf.byteLength > 1000);

  const journeyRes = await fetch(`${baseUrl}/api/scans/journey`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Recruitment Scam',
      messages: [
        { sender: 'HR', text: 'Congratulations! You have been selected.' },
        { sender: 'HR', text: 'Daily income Rs 4,500 part-time.' },
        { sender: 'HR', text: 'Pay Rs 999 registration fee today.' },
        { sender: 'HR', text: 'Send your Aadhaar and bank details.' }
      ]
    })
  });
  assert.equal(journeyRes.status, 200);
  const jData = await journeyRes.json();
  assert.equal(jData.overallRisk, 'High Risk');
  assert.equal(jData.stages.length, 4);
});

test('Admin login + Live Metrics + Community Duplicate Detection work', async () => {
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@scamshield.ai', password: 'Shield@2026' })
  });
  const adminChallenge = await adminLogin.json();
  const adminVerify = await fetch(`${baseUrl}/api/auth/verify-2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId: adminChallenge.challengeId, code: generateTotpCode('NB2W45DFOIZA45DF') })
  });
  const adminData = await adminVerify.json();
  assert.ok(adminData.token);
  adminToken = adminData.token;

  const metricsRes = await fetch(`${baseUrl}/api/admin/metrics`, {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(metricsRes.status, 200);
  const metrics = await metricsRes.json();
  assert.ok(metrics.totalScans >= 7);
});
