import React, { useEffect, useState } from 'react';
import { BookOpen, Award, CheckCircle2, XCircle, Sparkles, Gamepad2 } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const REAL_VS_FAKE = [
  {
    prompt: 'Message A: "Dear Customer, SBI KYC pending. Click http://sbi-kyc-update-alert.xyz within 2 hrs or account blocked."',
    isFake: true,
    reason: 'Uses fear + urgency + unofficial .xyz lookalike domain.'
  },
  {
    prompt: 'Message B: "Your monthly statement is ready inside the official YONO SBI mobile app. Never share OTP with anyone."',
    isFake: false,
    reason: 'Directs you to the official app without links or credential requests.'
  }
];

export default function LearningPage() {
  const { language, refreshUser } = useAuth();
  const [quizzes, setQuizzes] = useState([]);
  const [progress, setProgress] = useState({ knowledgeScore: 0, safetyScore: 72, badges: [] });
  const [answers, setAnswers] = useState({});
  const [simStep, setSimStep] = useState(0);
  const [simFeedback, setSimFeedback] = useState('');
  const [rvfChoice, setRvfChoice] = useState({});

  const loadQuizzes = () => {
    apiRequest('/learning/quizzes').then((data) => {
      setQuizzes(data.quizzes || []);
      setProgress(data.progress || {});
    });
  };

  useEffect(() => {
    loadQuizzes();
  }, []);

  const submitAnswer = async (quizId, selectedIndex) => {
    const res = await apiRequest('/learning/answer', {
      method: 'POST',
      body: JSON.stringify({ quizId, selectedIndex })
    });
    setAnswers((prev) => ({ ...prev, [quizId]: { selectedIndex, ...res } }));
    if (res.updatedUser) {
      setProgress((prev) => ({
        ...prev,
        knowledgeScore: res.updatedUser.knowledgeScore,
        safetyScore: res.updatedUser.safetyScore,
        badges: res.updatedUser.badges
      }));
      refreshUser();
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner with learning-bg.jpg */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] shadow bg-[#FAF2EA]">
        <img src="/images/learning-bg.jpg" alt="Cyber Awareness Learning Zone" className="absolute inset-0 w-full h-full object-cover opacity-40" />
        <div className="relative z-10 bg-gradient-to-r from-[#FAF2EA]/95 to-[#FAF2EA]/75 p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
              <BookOpen size={28} className="text-[#2563EB]" /> Cyber Awareness &amp; Learning Zone
            </h1>
            <p className="text-xs sm:text-sm text-[#334155]">
              Practice spotting phishing, UPI tricks, fake jobs, and deepfake scams with regional language quizzes (EN / ಕನ್ನಡ / हिंदी).
            </p>
          </div>
          <div className="skin-card p-4 flex items-center gap-4">
            <div>
              <div className="text-[11px] font-bold text-[#475569]">Knowledge Score</div>
              <div className="text-2xl font-extrabold text-[#2563EB]">{progress.knowledgeScore} pts</div>
            </div>
            <div className="flex flex-wrap gap-1">
              {(progress.badges || []).map((b) => (
                <span key={b} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#172554]">
                  <Award size={12} className="text-[#D97706]" /> {b}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Scam Simulator */}
      <section className="skin-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
            <Gamepad2 size={20} className="text-[#0D9488]" /> Interactive Scam Simulator: Fake Refund Call
          </h2>
          <span className="text-xs font-bold text-[#0D9488]">Step {simStep + 1} of 2</span>
        </div>

        {simStep === 0 ? (
          <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE] space-y-3">
            <p className="text-sm font-semibold text-[#172554]">
              Scenario: A caller says: &ldquo;Sir, your ₹1,999 delivery refund is ready. Open PhonePe and scan this QR code or share the 6-digit OTP to receive it.&rdquo;
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSimFeedback('Risky Choice! Scanning a QR code or sharing an OTP sends money OUT of your account.')}
                className="px-4 py-2 rounded-xl bg-white border border-[#DFBE9F] text-xs font-bold text-[#172554]"
              >
                Scan QR &amp; Enter UPI PIN
              </button>
              <button
                onClick={() => {
                  setSimFeedback('Great Defense! You never enter UPI PIN to receive refunds. Let us move to the next turn.');
                  setSimStep(1);
                }}
                className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-bold"
              >
                Refuse &amp; Check Official Shopping App Order Status
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE] space-y-3">
            <p className="text-sm font-semibold text-[#172554]">
              Next Turn: The caller gets angry and says &ldquo;If you don&apos;t install AnyDesk now, your refund expires forever!&rdquo;
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSimFeedback('Danger! AnyDesk gives the scammer remote screen control over your banking apps.')}
                className="px-4 py-2 rounded-xl bg-white border border-[#DFBE9F] text-xs font-bold text-[#172554]"
              >
                Install AnyDesk Quickly
              </button>
              <button
                onClick={() => setSimFeedback('Simulation Mastered! Hanging up on urgency pressure and reporting the number protects your funds.')}
                className="px-4 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-bold"
              >
                Hang Up, Block Caller &amp; Report on AI Scam Shield
              </button>
            </div>
          </div>
        )}
        {simFeedback && (
          <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#93C5FD] text-xs font-bold text-[#172554]">{simFeedback}</div>
        )}
      </section>

      {/* Identify the Scam Quiz */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-[#172554] flex items-center gap-2">
          <Sparkles size={20} className="text-[#2563EB]" /> Identify the Scam Quiz ({language.toUpperCase()})
        </h2>
        <div className="grid md:grid-cols-2 gap-5">
          {quizzes.map((q) => {
            const ans = answers[q.id];
            const qText = language === 'kn' ? q.question_kn : language === 'hi' ? q.question_hi : q.question_en;
            const expText = ans ? (language === 'kn' ? ans.explanation.kn : language === 'hi' ? ans.explanation.hi : ans.explanation.en) : '';
            return (
              <div key={q.id} className="skin-card p-5 space-y-3">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB]">{q.category}</span>
                  <span className="text-[#475569]">{q.difficulty}</span>
                </div>
                <p className="text-sm font-bold text-[#172554]">{qText}</p>
                {q.scenario_text && (
                  <div className="p-2.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] text-xs italic text-[#475569]">
                    &ldquo;{q.scenario_text}&rdquo;
                  </div>
                )}
                <div className="space-y-2">
                  {q.options.map((opt, idx) => {
                    const isPicked = ans?.selectedIndex === idx;
                    const isCorrect = ans?.correctIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => submitAnswer(q.id, idx)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition flex items-center justify-between gap-2 ${
                          ans
                            ? isCorrect
                              ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'
                              : isPicked
                              ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                              : 'bg-[#FAF2EA] border-[#EAD3BE] text-[#475569]'
                            : 'bg-[#FAF2EA] hover:bg-[#F4E5D6] border-[#EAD3BE] text-[#172554]'
                        }`}
                      >
                        <span>{opt}</span>
                        {ans && isCorrect && <CheckCircle2 size={15} className="text-[#16A34A] shrink-0" />}
                        {ans && isPicked && !isCorrect && <XCircle size={15} className="text-[#DC2626] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {ans && (
                  <div className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E293B]">
                    <strong>+{ans.pointsEarned} pts:</strong> {expText}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Real vs Fake Challenge */}
      <section className="skin-card p-6 space-y-4">
        <h2 className="font-extrabold text-base text-[#172554]">Real vs Fake Challenge</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {REAL_VS_FAKE.map((item, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE] space-y-3">
              <p className="text-xs sm:text-sm font-semibold text-[#172554]">{item.prompt}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setRvfChoice({ ...rvfChoice, [idx]: false })}
                  className="px-3 py-1.5 rounded-lg bg-[#DCFCE7] text-[#166534] text-xs font-bold"
                >
                  Real / Safe
                </button>
                <button
                  onClick={() => setRvfChoice({ ...rvfChoice, [idx]: true })}
                  className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] text-xs font-bold"
                >
                  Fake / Scam
                </button>
              </div>
              {rvfChoice[idx] !== undefined && (
                <div className="text-xs font-semibold text-[#172554]">
                  {rvfChoice[idx] === item.isFake ? 'Correct! ' : 'Watch out! '}
                  {item.reason}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
