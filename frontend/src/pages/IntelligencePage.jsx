import React, { useEffect, useState } from 'react';
import { BrainCircuit, Plus, Trash2, Send, MessageCircle, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const PRESETS = [
  {
    title: 'Fake Job Recruitment (₹45,000 -> ₹999 Fee -> Aadhaar)',
    messages: [
      { sender: 'Recruiter', text: 'Congratulations! You have been selected for our company remote operations role.' },
      { sender: 'Recruiter', text: 'You will receive ₹45,000 per month plus allowances.' },
      { sender: 'Recruiter', text: 'Pay ₹999 as a registration fee via UPI before 5 PM today to confirm.' },
      { sender: 'Recruiter', text: 'Send your Aadhaar card photo and bank account details for onboarding.' }
    ]
  },
  {
    title: 'Fake Bank KYC & Remote Access Escalation',
    messages: [
      { sender: 'Alert', text: 'Dear Customer, your SBI bank account will be suspended tonight due to pending KYC.' },
      { sender: 'Caller', text: 'I am calling from SBI KYC department. Install AnyDesk app immediately so I can help verify.' },
      { sender: 'Caller', text: 'Read out the 6-digit OTP you just received to prevent account freeze.' }
    ]
  }
];

export default function IntelligencePage() {
  const { language } = useAuth();
  const [title, setTitle] = useState('Suspicious Conversation Analysis');
  const [messages, setMessages] = useState([
    { sender: 'Contact', text: '' },
    { sender: 'Contact', text: '' }
  ]);
  const [journeyResult, setJourneyResult] = useState(null);
  const [savedJourneys, setSavedJourneys] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);

  // AI Safety Assistant state
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am your AI Scam Shield Assistant. Ask me anything about suspicious links, UPI QR requests, job offers, OTP safety, or deepfake voice calls.'
    }
  ]);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    apiRequest('/scans/journeys/list').then(setSavedJourneys).catch(() => {});
  }, []);

  const addMessage = () => setMessages([...messages, { sender: 'Contact', text: '' }]);
  const removeMessage = (idx) => setMessages(messages.filter((_, i) => i !== idx));
  const updateMessage = (idx, field, val) => {
    setMessages(messages.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  const reconstructJourney = async (e) => {
    e.preventDefault();
    setAnalyzing(true);
    try {
      const data = await apiRequest('/scans/journey', {
        method: 'POST',
        body: JSON.stringify({ title, messages, language })
      });
      setJourneyResult(data);
      const list = await apiRequest('/scans/journeys/list');
      setSavedJourneys(list);
    } finally {
      setAnalyzing(false);
    }
  };

  const askAssistant = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const q = chatInput.trim();
    setChatHistory((prev) => [...prev, { role: 'user', text: q }]);
    setChatInput('');
    setAsking(true);
    try {
      const res = await apiRequest('/scans/assistant', {
        method: 'POST',
        body: JSON.stringify({ question: q, language })
      });
      setChatHistory((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setChatHistory((prev) => [...prev, { role: 'assistant', text: `Error: ${err.message}` }]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] p-6 sm:p-8 bg-[#F4E5D6]">
        <img src="/images/ai-shield-bg.jpg" alt="AI Intelligence Center" className="absolute inset-0 w-full h-full object-cover opacity-35" />
        <div className="relative z-10 max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
            <BrainCircuit size={28} className="text-[#0D9488]" /> AI Intelligence Center
          </h1>
          <p className="text-xs sm:text-sm text-[#334155] mt-1">
            Reconstruct entire multi-message scam conversations step-by-step and consult the Context-Aware AI Safety Assistant.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Scam Journey Reconstruction Builder */}
        <div className="lg:col-span-7 space-y-5">
          <form onSubmit={reconstructJourney} className="skin-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-extrabold text-base text-[#172554]">Scam Journey Reconstruction</h2>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setTitle(p.title);
                      setMessages(p.messages);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#2563EB]"
                  >
                    Preset {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Conversation title"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-sm font-semibold text-[#172554]"
            />

            <div className="space-y-2.5">
              {messages.map((m, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <input
                    type="text"
                    value={m.sender}
                    onChange={(e) => updateMessage(idx, 'sender', e.target.value)}
                    className="w-28 px-2.5 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs font-bold text-[#172554]"
                    placeholder="Sender"
                  />
                  <textarea
                    rows={2}
                    value={m.text}
                    onChange={(e) => updateMessage(idx, 'text', e.target.value)}
                    placeholder={`Message step ${idx + 1}...`}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs text-[#172554]"
                  />
                  {messages.length > 1 && (
                    <button type="button" onClick={() => removeMessage(idx)} className="p-2 text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={addMessage}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs font-bold text-[#172554]"
              >
                <Plus size={14} /> Add Conversation Turn
              </button>
              <button
                type="submit"
                disabled={analyzing}
                className="px-5 py-2.5 rounded-xl bg-[#172554] hover:bg-[#1E3A8A] text-white text-xs sm:text-sm font-bold shadow"
              >
                {analyzing ? 'Reconstructing...' : 'Reconstruct Scam Journey'}
              </button>
            </div>
          </form>

          {/* Reconstructed Timeline */}
          {journeyResult && (
            <div className="skin-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-extrabold text-white ${
                      journeyResult.overallRisk === 'High Risk' ? 'bg-[#DC2626]' : 'bg-[#D97706]'
                    }`}
                  >
                    {journeyResult.overallRisk}
                  </span>
                  <span className="ml-2 text-sm font-extrabold text-[#172554]">{journeyResult.scamCategory}</span>
                </div>
              </div>

              <div className="space-y-3 border-l-2 border-[#2563EB] pl-4 ml-2">
                {journeyResult.stages.map((st) => (
                  <div key={st.step} className="p-3.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] relative">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#2563EB]">
                        Stage {st.step}: {st.stage}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-[#DFBE9F] text-[#172554]">
                        {st.tactic}
                      </span>
                    </div>
                    <p className="text-xs text-[#1E293B] mt-1">{st.message}</p>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-1.5 text-xs">
                <div className="font-extrabold text-[#172554] flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#2563EB]" /> AI Journey Conclusion
                </div>
                <p className="text-[#1E293B]">{journeyResult.conclusion?.[language] || journeyResult.conclusion?.en}</p>
              </div>
            </div>
          )}

          {/* Saved Journeys */}
          {savedJourneys.length > 0 && (
            <div className="skin-card p-5 space-y-2">
              <h3 className="font-bold text-xs uppercase text-[#475569]">Recent Reconstructed Journeys</h3>
              <div className="space-y-2">
                {savedJourneys.slice(0, 4).map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setJourneyResult(j)}
                    className="w-full text-left p-3 rounded-xl bg-[#FAF2EA] hover:bg-[#F4E5D6] border border-[#EAD3BE] flex items-center justify-between text-xs"
                  >
                    <span className="font-bold text-[#172554]">{j.title}</span>
                    <span className="font-bold text-[#DC2626]">{j.overallRisk}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* AI Safety Assistant */}
        <div className="lg:col-span-5 skin-card p-5 flex flex-col h-[600px]">
          <div className="pb-3 border-b border-[#EAD3BE] flex items-center gap-2">
            <MessageCircle size={20} className="text-[#0D9488]" />
            <div>
              <h2 className="font-extrabold text-sm text-[#172554]">AI Safety Assistant</h2>
              <p className="text-[11px] text-[#475569]">Context-aware guidance in English, Kannada &amp; Hindi</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-4 space-y-3">
            {chatHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-2xl text-xs sm:text-sm max-w-[90%] whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'ml-auto bg-[#172554] text-white'
                    : 'mr-auto bg-[#FAF2EA] border border-[#EAD3BE] text-[#1E293B]'
                }`}
              >
                {msg.text}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5 pb-2">
            {[
              'Someone sent a QR code to pay me',
              'HR asked ₹999 job registration fee',
              'I shared my OTP by mistake'
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setChatInput(q)}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB] font-semibold"
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={askAssistant} className="flex gap-2 pt-2 border-t border-[#EAD3BE]">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask AI Scam Shield..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs sm:text-sm text-[#172554]"
            />
            <button
              type="submit"
              disabled={asking}
              className="px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-xs flex items-center gap-1"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
