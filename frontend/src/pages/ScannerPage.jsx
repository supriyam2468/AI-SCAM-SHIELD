import React, { useState } from 'react';
import {
  ScanSearch,
  Link2,
  Mail,
  MessageSquare,
  Image as ImageIcon,
  QrCode,
  Briefcase,
  TrendingUp,
  ShoppingBag,
  Phone,
  Mic,
  MicOff,
  FileWarning,
  Shield,
  Upload,
  Lock
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import ScanResultCard from '../components/ScanResultCard.jsx';

const SCAN_MODES = [
  { id: 'whatsapp', label: 'WhatsApp / Chat', icon: MessageSquare, kind: 'text', placeholder: 'Paste any WhatsApp message or chat snippet you received...' },
  { id: 'url', label: 'Smart URL & Domain', icon: Link2, kind: 'text', placeholder: 'Paste a suspicious website link or domain (e.g., https://...)' },
  { id: 'email', label: 'Email Scam', icon: Mail, kind: 'text', placeholder: 'Paste the suspicious email content and sender details...' },
  { id: 'email_header', label: 'Email Header (SPF/DKIM)', icon: Shield, kind: 'text', placeholder: 'Paste raw email headers (From, Return-Path, Reply-To, Authentication-Results)...' },
  { id: 'sms', label: 'SMS Phishing', icon: MessageSquare, kind: 'text', placeholder: 'Paste any SMS alert (bank KYC, electricity disconnection, courier, OTP)...' },
  { id: 'screenshot', label: 'Screenshot OCR', icon: ImageIcon, kind: 'upload', accept: 'image/*' },
  { id: 'qr', label: 'QR Code Scanner', icon: QrCode, kind: 'upload', accept: 'image/*' },
  { id: 'job', label: 'Job Offer Check', icon: Briefcase, kind: 'text', placeholder: 'Paste the job offer, salary promise, or recruiter message...' },
  { id: 'investment', label: 'Investment / Crypto', icon: TrendingUp, kind: 'text', placeholder: 'Paste the investment or trading group pitch...' },
  { id: 'shopping', label: 'Shopping & Seller Trust', icon: ShoppingBag, kind: 'text', placeholder: 'Paste the online shopping deal, seller link, or payment terms...' },
  { id: 'phone', label: 'Phone Risk Check', icon: Phone, kind: 'text', placeholder: 'Enter the phone number and what the caller claimed...' },
  { id: 'voice', label: 'Voice / Deepfake Check', icon: Mic, kind: 'text', placeholder: 'Dictate or paste the voice note / call transcript...' },
  { id: 'file', label: 'Suspicious File Check', icon: FileWarning, kind: 'upload', accept: '*/*' }
];

export default function ScannerPage() {
  const { language } = useAuth();
  const [selectedMode, setSelectedMode] = useState(SCAN_MODES[0]);
  const [content, setContent] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [privacyFirst, setPrivacyFirst] = useState(true);
  const [scanLang, setScanLang] = useState(language || 'en');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const chooseMode = (m) => {
    setSelectedMode(m);
    setSelectedFile(null);
    setError('');
  };

  const toggleVoiceDictation = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice dictation is not supported in this browser. Type or paste your text directly.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = scanLang === 'kn' ? 'kn-IN' : scanLang === 'hi' ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || '';
      if (spoken) setContent((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.start();
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let data;
      if (selectedMode.kind === 'upload') {
        if (!selectedFile) throw new Error('Please choose a file to scan.');
        const form = new FormData();
        form.append('file', selectedFile);
        form.append('mode', selectedMode.id);
        form.append('language', scanLang);
        form.append('privacyFirst', String(privacyFirst));
        data = await apiRequest('/scans/upload', { method: 'POST', body: form });
      } else {
        if (!content.trim()) throw new Error('Please paste or dictate a message, URL, or number to analyze.');
        data = await apiRequest('/scans/analyze', {
          method: 'POST',
          body: JSON.stringify({
            inputType: selectedMode.id,
            content,
            language: scanLang,
            privacyFirst
          })
        });
      }
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] p-6 sm:p-8 bg-[#F4E5D6]">
        <img src="/images/ai-shield-bg.jpg" alt="Unified Scanner" className="absolute inset-0 w-full h-full object-cover opacity-35" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
              <ScanSearch size={28} className="text-[#2563EB]" /> Unified Multi-Format AI Scam Scanner
            </h1>
            <p className="text-xs sm:text-sm text-[#334155] mt-1">
              Paste any real message, link, email header, screenshot (OCR), QR image, or file for multi-layer fraud analysis.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FFFDFB] border border-[#DFBE9F] text-xs font-bold text-[#172554] cursor-pointer">
              <input
                type="checkbox"
                checked={privacyFirst}
                onChange={(e) => setPrivacyFirst(e.target.checked)}
                className="accent-[#0D9488]"
              />
              <Lock size={14} className="text-[#0D9488]" />
              Privacy-First Auto-Redaction
            </label>
            <select
              value={scanLang}
              onChange={(e) => setScanLang(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FFFDFB] border border-[#DFBE9F] text-xs font-bold text-[#172554]"
            >
              <option value="en">Explain in English</option>
              <option value="kn">ಕನ್ನಡದಲ್ಲಿ ವಿವರಿಸಿ</option>
              <option value="hi">हिंदी में समझाएं</option>
            </select>
          </div>
        </div>
      </div>

      {/* Format Selector */}
      <div className="skin-card p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-[#475569] mb-3">Select Input Format</div>
        <div className="flex flex-wrap gap-2">
          {SCAN_MODES.map((m) => {
            const Icon = m.icon;
            const active = selectedMode.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => chooseMode(m)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                  active
                    ? 'bg-[#172554] text-white shadow-sm'
                    : 'bg-[#FAF2EA] hover:bg-[#F4E5D6] text-[#172554] border border-[#EAD3BE]'
                }`}
              >
                <Icon size={14} />
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scanner Input Form */}
      <form onSubmit={handleAnalyze} className="skin-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-extrabold text-base text-[#172554]">{selectedMode.label} Input</h2>
          {selectedMode.kind === 'text' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleVoiceDictation}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  listening ? 'bg-[#DC2626] text-white border-[#DC2626]' : 'bg-[#FAF2EA] text-[#172554] border-[#DFBE9F]'
                }`}
              >
                {listening ? <MicOff size={14} /> : <Mic size={14} />}
                {listening ? 'Listening...' : 'Voice Input'}
              </button>
              {content && (
                <button
                  type="button"
                  onClick={() => setContent('')}
                  className="text-xs font-bold text-[#475569] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {selectedMode.kind === 'text' ? (
          <textarea
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={selectedMode.placeholder}
            className="w-full p-4 rounded-2xl bg-[#FAF2EA] border border-[#DFBE9F] text-sm text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
        ) : (
          <div className="p-8 rounded-2xl border-2 border-dashed border-[#DFBE9F] bg-[#FAF2EA] text-center space-y-3">
            <Upload size={32} className="mx-auto text-[#2563EB]" />
            <div className="text-sm font-bold text-[#172554]">
              {selectedMode.id === 'screenshot'
                ? 'Upload Chat/SMS/Payment Screenshot for Tesseract OCR Analysis'
                : selectedMode.id === 'qr'
                ? 'Upload QR Code Image (UPI / Payment / Web Link) for Safe Decoding'
                : 'Upload Suspicious File (Safe Magic-Byte & SHA-256 Inspection — Never Executed)'}
            </div>
            <input
              type="file"
              accept={selectedMode.accept}
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="block mx-auto text-xs text-[#475569] file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#172554] file:text-white file:font-bold"
            />
            {selectedFile && (
              <div className="text-xs font-semibold text-[#0D9488]">
                Selected: {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
              </div>
            )}
          </div>
        )}

        {error && <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-semibold text-[#DC2626]">{error}</div>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#475569]">
            {privacyFirst
              ? 'PII Redaction ON: Aadhaar, PAN, phone numbers & emails are masked before storage.'
              : 'PII Redaction OFF: Storing full text in your private history.'}
          </span>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-extrabold text-sm shadow-md transition"
          >
            {loading ? 'Running Unified AI Engine...' : 'Analyze with AI Scam Shield'}
          </button>
        </div>
      </form>

      {result && <ScanResultCard result={result} />}
    </div>
  );
}
