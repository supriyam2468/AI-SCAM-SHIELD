import React, { useState } from 'react';
import { ShieldAlert, MousePointerClick, CreditCard, KeyRound, Globe, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function PreventPage() {
  const { language } = useAuth();
  const [tool, setTool] = useState('before_pay');
  const [answers, setAnswers] = useState({});
  const [extraText, setExtraText] = useState('');
  const [decisionResult, setDecisionResult] = useState(null);

  // Domain / Safe Link Preview state
  const [domainInput, setDomainInput] = useState('');
  const [domainInfo, setDomainInfo] = useState(null);
  const [checkingDomain, setCheckingDomain] = useState(false);

  const toggleAnswer = (key) => setAnswers((prev) => ({ ...prev, [key]: !prev[key] }));

  const runProactiveCheck = async (e) => {
    e.preventDefault();
    const res = await apiRequest('/scans/proactive-check', {
      method: 'POST',
      body: JSON.stringify({ tool, answers, input: extraText, language })
    });
    setDecisionResult(res);
  };

  const previewDomain = async (e) => {
    e.preventDefault();
    setCheckingDomain(true);
    try {
      const res = await apiRequest('/scans/domain-info', {
        method: 'POST',
        body: JSON.stringify({ urlOrDomain: domainInput })
      });
      setDomainInfo(res);
    } finally {
      setCheckingDomain(false);
    }
  };

  const CHECKLISTS = {
    before_pay: [
      { key: 'askedToScanQrToReceive', label: 'Did someone ask you to scan a QR code or enter UPI PIN to RECEIVE money?' },
      { key: 'registrationOrCustomsFee', label: 'Are they asking for a registration, KYC, courier, or customs release fee first?' },
      { key: 'promisedHighReturns', label: 'Does the offer promise guaranteed or doubled profits in hours/days?' },
      { key: 'unverifiedSellerOrUrgent', label: 'Are they demanding prepaid-only payment within 10–30 minutes?' }
    ],
    before_click: [
      { key: 'unexpectedUrgentMessage', label: 'Did the link arrive with an urgent warning (account blocked, parcel held)?' },
      { key: 'asksForOtpOrLogin', label: 'Does it ask you to log into netbanking, PAN, or KYC outside the official app?' },
      { key: 'shortenedOrOddDomain', label: 'Is it a shortened URL (bit.ly) or an unusual extension (.xyz, .top, .site)?' }
    ],
    suspicious_request: [
      { key: 'askedForOtpOrPin', label: 'Did the caller/message ask for your OTP, CVV, ATM PIN, or UPI PIN?' },
      { key: 'askedRemoteAccessApp', label: 'Did they ask you to install AnyDesk, TeamViewer, or QuickSupport?' },
      { key: 'askedAadhaarOrBankOverChat', label: 'Did they request Aadhaar, PAN, or bank passbook photos over WhatsApp?' }
    ]
  };

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] p-6 sm:p-8 bg-[#F4E5D6]">
        <img src="/images/community-bg.svg" alt="Proactive Prevention" className="absolute inset-0 w-full h-full object-cover opacity-80" />
        <div className="relative z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
            <ShieldAlert size={28} className="text-[#D97706]" /> Proactive Scam Prevention Assistants
          </h1>
          <p className="text-xs sm:text-sm text-[#334155] mt-1">
            Verify before you click, pay, or share sensitive details — plus run live DNS, TLS certificate, SPF/DMARC, and redirect inspection safely.
          </p>
        </div>
      </div>

      {/* Tool Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'before_pay', label: 'Before You Pay (UPI / Bank)', icon: CreditCard },
          { id: 'before_click', label: 'Before You Click Assistant', icon: MousePointerClick },
          { id: 'suspicious_request', label: 'Suspicious Request Checker', icon: KeyRound }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                setTool(t.id);
                setAnswers({});
                setDecisionResult(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                tool === t.id ? 'bg-[#172554] text-white' : 'bg-[#FFFDFB] border border-[#DFBE9F] text-[#172554]'
              }`}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Safe Decision Assistant */}
        <form onSubmit={runProactiveCheck} className="lg:col-span-7 skin-card p-6 space-y-4">
          <h2 className="font-extrabold text-base text-[#172554]">Safe Decision Checklist</h2>
          <div className="space-y-2.5">
            {CHECKLISTS[tool].map((item) => (
              <label
                key={item.key}
                className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] cursor-pointer text-xs sm:text-sm text-[#172554]"
              >
                <input
                  type="checkbox"
                  checked={Boolean(answers[item.key])}
                  onChange={() => toggleAnswer(item.key)}
                  className="mt-1 accent-[#DC2626]"
                />
                <span className="font-medium">{item.label}</span>
              </label>
            ))}
          </div>

          <textarea
            rows={3}
            value={extraText}
            onChange={(e) => setExtraText(e.target.value)}
            placeholder="Optional: Paste the UPI ID, message, or link for unified AI cross-checking..."
            className="w-full p-3.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs sm:text-sm text-[#172554]"
          />

          <button type="submit" className="px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm shadow">
            Get Safe Decision Recommendation
          </button>

          {decisionResult && (
            <div
              className={`p-4 rounded-2xl border space-y-2 ${
                decisionResult.riskScore >= 50
                  ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                  : decisionResult.riskScore >= 25
                  ? 'bg-[#FFFBEB] border-[#FCD34D]'
                  : 'bg-[#F0FDF4] border-[#86EFAC]'
              }`}
            >
              <div className="font-extrabold text-base text-[#172554]">{decisionResult.decision}</div>
              {decisionResult.warnings.map((w, i) => (
                <p key={i} className="text-xs text-[#334155]">
                  • {w}
                </p>
              ))}
              {!decisionResult.warnings.length && (
                <p className="text-xs text-[#16A34A] flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 size={15} /> No red flags selected, but always confirm recipient identity independently.
                </p>
              )}
            </div>
          )}
        </form>

        {/* Safe Link Preview & Domain Info Checker */}
        <div className="lg:col-span-5 skin-card p-6 space-y-4">
          <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
            <Globe size={18} className="text-[#0D9488]" /> Safe Link Preview &amp; Domain Inspector
          </h2>
          <p className="text-xs text-[#475569]">
            Inspects domain structure, brand impersonation, DNS resolution, and threat database status without opening the webpage.
          </p>

          <form onSubmit={previewDomain} className="space-y-3">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs sm:text-sm text-[#172554]"
              placeholder="Enter URL or domain (e.g., sbi-kyc-update-alert.xyz)"
            />
            <button
              type="submit"
              disabled={checkingDomain}
              className="w-full py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-xs sm:text-sm"
            >
              {checkingDomain ? 'Inspecting Safely...' : 'Inspect Domain Safely'}
            </button>
          </form>

          {domainInfo && (
            <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE] space-y-2 text-xs">
              <div>
                <span className="font-bold text-[#172554]">Hostname:</span> {domainInfo.hostname}
              </div>
              <div>
                <span className="font-bold text-[#172554]">DNS A Records:</span> {domainInfo.dnsStatus}{' '}
                {domainInfo.dnsRecords?.length ? `(${domainInfo.dnsRecords.join(', ')})` : ''}
              </div>
              <div>
                <span className="font-bold text-[#172554]">MX Mail Servers:</span>{' '}
                {domainInfo.mxRecords?.length ? domainInfo.mxRecords.join(', ') : 'None found'}
              </div>
              <div>
                <span className="font-bold text-[#172554]">SPF / DMARC:</span>{' '}
                {domainInfo.spfRecord ? 'SPF Present' : 'No SPF'} • {domainInfo.dmarcRecord ? 'DMARC Present' : 'No DMARC'}
              </div>
              {domainInfo.tlsInfo && (
                <div>
                  <span className="font-bold text-[#172554]">SSL/TLS Certificate:</span>{' '}
                  {domainInfo.tlsInfo.valid ? `Valid (${domainInfo.tlsInfo.issuer})` : `Warning: ${domainInfo.tlsInfo.error || domainInfo.tlsInfo.authorizationError}`}
                </div>
              )}
              {domainInfo.redirectHops?.length > 0 && (
                <div>
                  <span className="font-bold text-[#172554]">Redirect Trace:</span>{' '}
                  {domainInfo.redirectHops.map((h) => `${h.url} [${h.status}]`).join(' → ')}
                </div>
              )}
              {domainInfo.threatMatch && (
                <div className="p-2 rounded-lg bg-[#FEE2E2] text-[#DC2626] font-bold">
                  Threat Intel Match: {domainInfo.threatMatch.description}
                </div>
              )}
              {domainInfo.urlAnalysis?.indicators?.map((ind, idx) => (
                <div key={idx} className="p-2 rounded-lg bg-white border border-[#EAD3BE]">
                  <span className="font-bold text-[#D97706]">{ind.label}:</span> {ind.detail}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
