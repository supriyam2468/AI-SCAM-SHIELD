import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Download,
  Flag,
  ThumbsUp,
  ThumbsDown,
  Languages,
  CheckCircle2,
  Sparkles,
  Lock
} from 'lucide-react';
import { apiRequest, downloadScanPdf } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

function highlightPhrases(text, phrases = []) {
  if (!text || !phrases.length) return text;
  const escaped = phrases
    .filter((p) => p && p.length > 2)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) return text;
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = String(text).split(regex);
  return parts.map((part, i) => {
    const isMatch = phrases.some((p) => p.toLowerCase() === part.toLowerCase());
    return isMatch ? (
      <mark key={i} className="bg-[#FEE2E2] text-[#991B1B] px-1 rounded font-semibold">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    );
  });
}

export default function ScanResultCard({ result }) {
  const { language } = useAuth();
  const [expLang, setExpLang] = useState(language || 'en');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [reportMsg, setReportMsg] = useState('');
  const [downloading, setDownloading] = useState(false);

  if (!result) return null;

  const isHigh = result.riskLevel === 'High Risk';
  const isSuspicious = result.riskLevel === 'Suspicious';

  const badgeClass = isHigh
    ? 'bg-[#DC2626] text-white'
    : isSuspicious
    ? 'bg-[#D97706] text-white'
    : 'bg-[#16A34A] text-white';

  const borderClass = isHigh
    ? 'border-[#FCA5A5] bg-[#FEF2F2]/60'
    : isSuspicious
    ? 'border-[#FCD34D] bg-[#FFFBEB]/60'
    : 'border-[#86EFAC] bg-[#F0FDF4]/60';

  const RiskIcon = isHigh ? ShieldAlert : isSuspicious ? AlertTriangle : ShieldCheck;

  const submitFeedback = async (feedbackType) => {
    try {
      const res = await apiRequest(`/scans/${result.scanId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ feedbackType })
      });
      setFeedbackMsg(res.message);
    } catch (e) {
      setFeedbackMsg(e.message);
    }
  };

  const reportToCommunity = async () => {
    try {
      const firstUrl = result.urlsDetected?.[0];
      const indicatorType = firstUrl ? 'url' : result.inputType === 'phone' ? 'phone' : 'message_pattern';
      const indicatorValue = firstUrl || result.redactedContent.slice(0, 80);
      const res = await apiRequest('/community/report', {
        method: 'POST',
        body: JSON.stringify({
          indicatorType,
          indicatorValue,
          category: result.scamCategory,
          description: `Anonymized scan report (${result.riskLevel}): ${result.explanation?.en?.slice(0, 180)}`,
          evidenceSnippet: result.redactedContent.slice(0, 140)
        })
      });
      setReportMsg(res.message);
    } catch (e) {
      setReportMsg(e.message);
    }
  };

  const handlePdf = async () => {
    setDownloading(true);
    try {
      await downloadScanPdf(result.scanId);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="skin-card p-6 space-y-6">
      {/* Top Risk Banner */}
      <div className={`p-5 rounded-2xl border ${borderClass} flex flex-col md:flex-row md:items-center justify-between gap-4`}>
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-2xl ${badgeClass} shadow-sm`}>
            <RiskIcon size={28} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide ${badgeClass}`}>
                {result.riskLevel}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#172554] border border-[#BFDBFE]">
                {result.scamCategory}
              </span>
              {result.privacyRedacted && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#0D9488]/15 text-[#0D9488]">
                  <Lock size={11} /> Privacy-First Redacted
                </span>
              )}
            </div>
            <h3 className="text-lg font-extrabold text-[#172554] mt-2">{result.confidenceLabel}</h3>
            <p className="text-xs text-[#475569] mt-0.5">{result.confidenceSummary}</p>
          </div>
        </div>

        <div className="min-w-[170px] bg-[#FFFDFB] p-3.5 rounded-xl border border-[#EAD3BE]">
          <div className="flex justify-between text-xs font-bold text-[#172554] mb-1.5">
            <span>Evidence Risk Index</span>
            <span>{result.riskScore}/100</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#EAD3BE] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isHigh ? 'bg-[#DC2626]' : isSuspicious ? 'bg-[#D97706]' : 'bg-[#16A34A]'
              }`}
              style={{ width: `${result.riskScore}%` }}
            />
          </div>
        </div>
      </div>

      {/* Analyzed Content with Phrase Highlighting */}
      <div>
        <div className="text-xs font-bold uppercase tracking-wider text-[#172554] mb-2">
          Analyzed Content & Suspicious Phrase Highlighting
        </div>
        <div className="p-4 rounded-xl bg-[#FAF2EA] border border-[#E6D1BC] text-sm text-[#1E293B] leading-relaxed whitespace-pre-wrap">
          {highlightPhrases(result.redactedContent, result.suspiciousPhrases)}
        </div>
        {result.decodedQrPayload && (
          <div className="mt-2 text-xs text-[#0D9488] font-semibold">
            Decoded QR Payload: <code className="bg-[#FFFDFB] px-2 py-0.5 rounded border">{result.decodedQrPayload}</code>
          </div>
        )}
      </div>

      {/* Multilingual Explainable AI */}
      <div className="p-4 rounded-2xl bg-[#EFF6FF]/80 border border-[#BFDBFE]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 font-bold text-sm text-[#172554]">
            <Languages size={17} className="text-[#2563EB]" />
            Explainable AI Summary
          </div>
          <div className="flex items-center gap-1">
            {[
              { id: 'en', label: 'English' },
              { id: 'kn', label: 'ಕನ್ನಡ' },
              { id: 'hi', label: 'हिंदी' }
            ].map((l) => (
              <button
                key={l.id}
                onClick={() => setExpLang(l.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  expLang === l.id ? 'bg-[#2563EB] text-white' : 'bg-white text-[#172554] border border-[#BFDBFE]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-[#1E293B] leading-relaxed">{result.explanation?.[expLang] || result.explanation?.en}</p>
      </div>

      {/* Two-Column Breakdown: Indicators + Psychological Manipulation */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="p-4 rounded-2xl skin-surface">
          <h4 className="font-bold text-sm text-[#172554] mb-3 flex items-center gap-2">
            <Sparkles size={16} className="text-[#2563EB]" /> Technical & Threat Indicators ({result.indicators?.length || 0})
          </h4>
          {!result.indicators?.length ? (
            <p className="text-xs text-[#475569]">No technical or threat-database red flags triggered.</p>
          ) : (
            <ul className="space-y-2.5">
              {result.indicators.map((ind, idx) => (
                <li key={idx} className="p-2.5 rounded-xl bg-[#FFFDFB] border border-[#EAD3BE] text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#172554]">{ind.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        ind.severity === 'critical'
                          ? 'bg-[#FEE2E2] text-[#DC2626]'
                          : ind.severity === 'high'
                          ? 'bg-[#FEF3C7] text-[#D97706]'
                          : 'bg-[#EFF6FF] text-[#2563EB]'
                      }`}
                    >
                      {ind.severity}
                    </span>
                  </div>
                  <p className="text-[#475569] mt-1">{ind.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-4 rounded-2xl skin-surface space-y-4">
          <div>
            <h4 className="font-bold text-sm text-[#172554] mb-3">Psychological Manipulation Signals</h4>
            {!result.manipulationTactics?.length ? (
              <p className="text-xs text-[#475569]">No emotional urgency, fear, or greed manipulation detected.</p>
            ) : (
              <div className="space-y-2.5">
                {result.manipulationTactics.map((tac, idx) => (
                  <div key={idx} className="bg-[#FFFDFB] p-2.5 rounded-xl border border-[#EAD3BE]">
                    <div className="flex justify-between text-xs font-bold text-[#172554]">
                      <span>{tac.tactic}</span>
                      <span className="text-[#D97706]">{tac.score}/100</span>
                    </div>
                    <div className="w-full h-1.5 bg-[#EAD3BE] rounded-full mt-1.5 overflow-hidden">
                      <div className="h-full bg-[#D97706] rounded-full" style={{ width: `${tac.score}%` }} />
                    </div>
                    <div className="text-[11px] text-[#475569] mt-1">Phrases: {tac.evidence?.join(', ')}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {result.similarityMatches?.length > 0 && (
            <div>
              <h4 className="font-bold text-xs uppercase text-[#172554] mb-2">Known Scam Pattern Similarity</h4>
              <div className="space-y-1.5">
                {result.similarityMatches.map((sim, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs bg-[#FFFDFB] px-3 py-2 rounded-lg border border-[#EAD3BE]">
                    <span className="font-semibold text-[#172554]">{sim.template}</span>
                    <span className="font-bold text-[#2563EB]">{Math.round(sim.similarity * 100)}% match</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recommended Actions */}
      <div className="p-4 rounded-2xl bg-[#F0FDF4]/80 border border-[#BBF7D0]">
        <h4 className="font-bold text-sm text-[#172554] mb-2">Recommended Protective Actions</h4>
        <ul className="space-y-1.5">
          {result.recommendedActions?.map((act, idx) => (
            <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[#1E293B]">
              <CheckCircle2 size={16} className="text-[#16A34A] shrink-0 mt-0.5" />
              <span>{act}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Action Buttons: PDF + Community Report + Feedback */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EAD3BE]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handlePdf}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#172554] hover:bg-[#1E3A8A] text-white text-xs font-bold shadow-sm"
          >
            <Download size={15} />
            {downloading ? 'Preparing PDF...' : 'Download PDF Report'}
          </button>
          <button
            onClick={reportToCommunity}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFDFB] hover:bg-[#F4E5D6] border border-[#DFBE9F] text-[#172554] text-xs font-bold"
          >
            <Flag size={15} className="text-[#D97706]" />
            Submit Anonymized Warning
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#475569] font-medium">Was this accurate?</span>
          <button
            onClick={() => submitFeedback('accurate')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0] font-semibold"
          >
            <ThumbsUp size={13} /> Accurate
          </button>
          <button
            onClick={() => submitFeedback('false_positive')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] font-semibold"
          >
            <ThumbsDown size={13} /> False Alarm
          </button>
        </div>
      </div>

      {(feedbackMsg || reportMsg) && (
        <div className="text-xs font-semibold text-[#0D9488] bg-[#F0FDFA] border border-[#99F6E4] px-3 py-2 rounded-xl">
          {reportMsg || feedbackMsg}
        </div>
      )}
    </div>
  );
}
