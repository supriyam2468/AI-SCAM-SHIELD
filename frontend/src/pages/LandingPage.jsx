import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Shield,
  ScanSearch,
  BrainCircuit,
  ShieldAlert,
  LifeBuoy,
  CheckCircle2,
  ArrowRight,
  Lock,
  Languages,
  Users
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import ScanResultCard from '../components/ScanResultCard.jsx';

export default function LandingPage() {
  const { language } = useAuth();
  const navigate = useNavigate();
  const [quickInput, setQuickInput] = useState('');
  const [quickResult, setQuickResult] = useState(null);
  const [scanning, setScanning] = useState(false);

  const handleQuickScan = async (e) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    setScanning(true);
    try {
      const res = await apiRequest('/scans/analyze', {
        method: 'POST',
        body: JSON.stringify({ inputType: 'whatsapp', content: quickInput, language, privacyFirst: true })
      });
      setQuickResult(res);
    } finally {
      setScanning(false);
    }
  };

  const pillars = [
    {
      title: 'Detect',
      desc: 'Unified AI scanner for URLs, SMS, WhatsApp chats, emails, headers, screenshots (OCR), QR codes, jobs, and files.',
      icon: ScanSearch,
      color: 'bg-[#2563EB]',
      to: '/scanner'
    },
    {
      title: 'Explain',
      desc: 'Explainable AI highlights manipulation tactics, reconstructs multi-step scam journeys, and explains in English, Kannada & Hindi.',
      icon: BrainCircuit,
      color: 'bg-[#0D9488]',
      to: '/intelligence'
    },
    {
      title: 'Prevent',
      desc: 'Before You Click, Before You Pay, Safe Link Previews, Family Guardian alerts, and gamified Cyber Awareness quizzes.',
      icon: ShieldAlert,
      color: 'bg-[#D97706]',
      to: '/prevent'
    },
    {
      title: 'Protect',
      desc: 'Emergency Fraud Recovery workflows, action checklists, evidence preservation, and verified India 1930 / cybercrime.gov.in guidance.',
      icon: LifeBuoy,
      color: 'bg-[#DC2626]',
      to: '/emergency'
    }
  ];

  return (
    <div className="space-y-12">
      {/* Hero Section with Warm Mild Skin-Tone Background Image */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] shadow-lg">
        <img
          src="/images/hero-bg.jpg"
          alt="AI Scam Shield Protective Backdrop"
          className="absolute inset-0 w-full h-full object-cover opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#FAF2EA]/95 via-[#FAF2EA]/85 to-[#FAF2EA]/50" />

        <div className="relative z-10 p-6 sm:p-10 lg:p-14 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDFB]/90 border border-[#DFBE9F] text-xs font-bold text-[#172554] shadow-sm">
              <Lock size={14} className="text-[#0D9488]" />
              2FA Secured • Privacy-First Redaction • Multilingual AI (EN / ಕನ್ನಡ / हिंदी)
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#172554] leading-tight">
              AI Scam Shield
              <span className="block text-xl sm:text-2xl font-bold text-[#2563EB] mt-2">
                Detect. Explain. Prevent. Protect.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-[#334155] max-w-2xl leading-relaxed">
              More than a basic URL checker — an intelligent digital fraud detection, scam journey reconstruction,
              psychological manipulation analysis, family guardian, and emergency fraud recovery platform.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/scanner"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm shadow-md transition"
              >
                <ScanSearch size={18} /> Open Unified Smart Scanner
              </Link>
              <Link
                to="/intelligence"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FFFDFB] hover:bg-[#F4E5D6] border border-[#DFBE9F] text-[#172554] font-bold text-sm shadow-sm transition"
              >
                <BrainCircuit size={18} className="text-[#0D9488]" /> Try Scam Journey AI
              </Link>
              <Link
                to="/emergency"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-bold text-sm shadow-sm transition"
              >
                <LifeBuoy size={18} /> Emergency Help
              </Link>
            </div>
          </div>

          {/* Interactive Quick-Scan Widget */}
          <div className="lg:col-span-5 skin-card p-5 backdrop-blur-md">
            <div className="flex items-center justify-between mb-3">
              <span className="font-extrabold text-sm text-[#172554] flex items-center gap-2">
                <Shield size={18} className="text-[#2563EB]" /> Instant Fraud Check
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#0D9488]/15 text-[#0D9488]">
                Live Unified Engine
              </span>
            </div>
            <form onSubmit={handleQuickScan} className="space-y-3">
              <textarea
                rows={4}
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Paste any suspicious SMS, WhatsApp message, URL, or job offer..."
                className="w-full p-3 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs sm:text-sm text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={scanning}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#172554] hover:bg-[#1E3A8A] text-white font-bold text-xs sm:text-sm transition"
                >
                  {scanning ? 'Analyzing Multi-Layer Signals...' : 'Analyze Immediately'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/scanner')}
                  className="py-2.5 px-3 rounded-xl bg-[#F4E5D6] text-[#172554] font-bold text-xs"
                >
                  OCR / QR →
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {quickResult && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-[#172554]">Instant Analysis Result</h2>
            <button onClick={() => setQuickResult(null)} className="text-xs text-[#475569] underline">
              Dismiss
            </button>
          </div>
          <ScanResultCard result={quickResult} />
        </section>
      )}

      {/* Four Major Pillars */}
      <section className="space-y-4">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl font-extrabold text-[#172554]">Four Pillars of Digital Protection</h2>
          <p className="text-sm text-[#475569] mt-1">
            Designed for students, working professionals, families, and elderly citizens.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <Link key={p.title} to={p.to} className="skin-card p-5 hover:-translate-y-1 transition group">
                <div className={`w-11 h-11 rounded-xl ${p.color} text-white flex items-center justify-center mb-4 shadow-sm`}>
                  <Icon size={22} />
                </div>
                <h3 className="font-extrabold text-lg text-[#172554] flex items-center justify-between">
                  {p.title}
                  <ArrowRight size={16} className="opacity-0 group-hover:opacity-100 transition text-[#2563EB]" />
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] mt-2 leading-relaxed">{p.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Signature Innovation Showcase with ai-shield-bg */}
      <section className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] shadow">
        <img src="/images/ai-shield-bg.jpg" alt="AI Intelligence Backdrop" className="absolute inset-0 w-full h-full object-cover opacity-55" />
        <div className="relative z-10 bg-[#FAF2EA]/85 p-6 sm:p-10 grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="px-3 py-1 rounded-full bg-[#2563EB]/10 text-[#2563EB] text-xs font-extrabold uppercase">
              Signature Innovation
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172554]">
              Scam Journey Reconstruction &amp; Psychological Manipulation AI
            </h2>
            <p className="text-sm text-[#334155] leading-relaxed">
              Ordinary detectors only inspect a single URL or keyword. AI Scam Shield reconstructs the entire multi-message
              escalation—showing how scammers move from <strong>Trust Building</strong> to <strong>Attractive Offers</strong>,{' '}
              <strong>Upfront Payment Demands</strong>, and <strong>Aadhaar/OTP Harvesting</strong>.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-[#172554]">
              <div className="p-3 rounded-xl bg-[#FFFDFB]/90 border border-[#EAD3BE] flex items-center gap-2">
                <Languages size={16} className="text-[#0D9488]" /> English, Kannada &amp; Hindi
              </div>
              <div className="p-3 rounded-xl bg-[#FFFDFB]/90 border border-[#EAD3BE] flex items-center gap-2">
                <Users size={16} className="text-[#2563EB]" /> Family Guardian &amp; Elderly UI
              </div>
            </div>
            <Link
              to="/intelligence"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#172554] text-white text-sm font-bold"
            >
              Launch Scam Journey Builder <ArrowRight size={16} />
            </Link>
          </div>

          <div className="skin-card p-5 space-y-3">
            <div className="text-xs font-bold uppercase text-[#0D9488]">Example: Fake Job Recruitment Timeline</div>
            {[
              { step: '1. Trust Building', text: '"Congratulations! You have been selected for our company."', color: 'border-[#93C5FD] bg-[#EFF6FF]' },
              { step: '2. Attractive Offer', text: '"You will receive ₹45,000 per month remote salary."', color: 'border-[#FCD34D] bg-[#FFFBEB]' },
              { step: '3. Payment Request', text: '"Pay ₹999 as a registration fee via UPI today."', color: 'border-[#FCA5A5] bg-[#FEF2F2]' },
              { step: '4. Sensitive Info Harvest', text: '"Send your Aadhaar card and bank details."', color: 'border-[#EF4444] bg-[#FEE2E2]' }
            ].map((item) => (
              <div key={item.step} className={`p-3 rounded-xl border ${item.color}`}>
                <div className="text-xs font-extrabold text-[#172554]">{item.step}</div>
                <div className="text-xs text-[#334155] mt-0.5">{item.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why AI Scam Shield is Different */}
      <section className="skin-card p-6 sm:p-8">
        <h2 className="text-xl font-extrabold text-[#172554] mb-4">How AI Scam Shield Differs from Ordinary Detectors</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#EAD3BE] text-[#172554]">
                <th className="py-2.5 pr-4">Ordinary Scam Detector</th>
                <th className="py-2.5">AI Scam Shield</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4E5D6]">
              {[
                ['Checks only URLs', 'Unified engine for URLs, SMS, WhatsApp, Email Headers, OCR Screenshots, QR Codes, Jobs & Files'],
                ['Shows binary safe/unsafe', 'Evidence-weighted Risk Index + Explainable indicators + Downloadable PDF report'],
                ['Analyzes one isolated message', 'Reconstructs complete multi-message Scam Journeys'],
                ['Detects only keywords', 'Scores psychological manipulation (Urgency, Fear, Greed, Authority, Secrecy)'],
                ['Mostly English only', 'Supports English, Kannada (ಕನ್ನಡ) & Hindi (हिंदी) explanations'],
                ['Stops after detection', 'Includes Emergency Recovery (1930 guide), Family Guardian & Learning Zone']
              ].map(([oldWay, newWay]) => (
                <tr key={oldWay}>
                  <td className="py-2.5 pr-4 text-[#64748B]">{oldWay}</td>
                  <td className="py-2.5 font-semibold text-[#172554] flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-[#16A34A] shrink-0" />
                    {newWay}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
