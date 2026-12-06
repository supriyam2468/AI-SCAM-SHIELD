import React, { useEffect, useState } from 'react';
import { LifeBuoy, PhoneCall, ExternalLink, CheckSquare, Square, Camera, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../api/client.js';

const INCIDENTS = [
  { id: 'money_transferred', label: 'Money Transferred / UPI Fraud', badge: 'Call 1930 Immediately' },
  { id: 'shared_otp', label: 'Shared OTP / PIN / CVV', badge: 'Freeze Bank & Cards' },
  { id: 'installed_app', label: 'Installed Suspicious App (AnyDesk / APK)', badge: 'Disconnect Internet' },
  { id: 'clicked_link', label: 'Clicked Suspicious Link', badge: 'Secure Accounts' },
  { id: 'shared_details', label: 'Shared Aadhaar / PAN / Bank Details', badge: 'Lock Biometrics' }
];

export default function EmergencyPage() {
  const [templates, setTemplates] = useState({});
  const [cases, setCases] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState('money_transferred');
  const [activeCase, setActiveCase] = useState(null);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    apiRequest('/emergency/cases').then((data) => {
      setTemplates(data.templates || {});
      setCases(data.cases || []);
      if (data.cases?.length) setActiveCase(data.cases[0]);
    });
  }, []);

  const startEmergencyWorkflow = async (incidentId) => {
    setSelectedIncident(incidentId);
    const created = await apiRequest('/emergency/cases', {
      method: 'POST',
      body: JSON.stringify({ incidentType: incidentId, notes })
    });
    setActiveCase(created);
    setCases((prev) => [created, ...prev]);
  };

  const toggleStep = async (stepId) => {
    if (!activeCase) return;
    const nextChecklist = activeCase.checklist.map((item) =>
      item.id === stepId ? { ...item, completed: !item.completed } : item
    );
    const completedAll = nextChecklist.every((i) => i.completed);
    const updated = await apiRequest(`/emergency/cases/${activeCase.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ checklist: nextChecklist, status: completedAll ? 'stabilized' : 'active' })
    });
    setActiveCase({ ...activeCase, ...updated });
  };

  const currentList = activeCase?.checklist || templates[selectedIncident] || [];

  return (
    <div className="space-y-8">
      {/* Calming Emergency Hero with emergency-bg.jpg */}
      <div className="relative overflow-hidden rounded-3xl border border-[#FCA5A5] shadow-md bg-[#FAF2EA]">
        <img src="/images/emergency-bg.jpg" alt="Emergency Fraud Support" className="absolute inset-0 w-full h-full object-cover opacity-55" />
        <div className="relative z-10 bg-gradient-to-r from-[#FAF2EA]/95 to-[#FAF2EA]/80 p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#DC2626] text-white text-xs font-extrabold">
              <LifeBuoy size={14} /> EMERGENCY FRAUD RECOVERY MODE
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-[#172554]">Stay Calm. Act Fast in the Golden Hour.</h1>
            <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
              Choose what happened below to follow a step-by-step recovery checklist. For financial cyber fraud in India, contact
              official authorities immediately — <strong>AI Scam Shield guides you and does not automatically file complaints.</strong>
            </p>
          </div>

          <div className="skin-card p-5 border-[#FCA5A5] min-w-[270px] space-y-2.5">
            <div className="text-xs font-extrabold uppercase text-[#DC2626] flex items-center gap-1.5">
              <PhoneCall size={15} /> Official India Reporting Channels
            </div>
            <div className="text-lg font-extrabold text-[#172554]">Helpline: 1930</div>
            <p className="text-[11px] text-[#475569]">24x7 National Cybercrime Financial Fraud Helpline (Golden Hour Freeze).</p>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-[#172554] text-white text-xs font-bold"
            >
              Open cybercrime.gov.in <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </div>

      {/* Incident Selector */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {INCIDENTS.map((inc) => (
          <button
            key={inc.id}
            onClick={() => startEmergencyWorkflow(inc.id)}
            className={`text-left p-4 rounded-2xl border transition ${
              (activeCase?.incident_type || selectedIncident) === inc.id
                ? 'bg-[#DC2626] text-white border-[#DC2626] shadow'
                : 'skin-card hover:bg-[#F4E5D6] text-[#172554]'
            }`}
          >
            <div className="text-[10px] font-extrabold uppercase opacity-85">{inc.badge}</div>
            <div className="text-sm font-extrabold mt-1">{inc.label}</div>
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Action Checklist */}
        <div className="lg:col-span-7 skin-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-lg text-[#172554]">
              Emergency Action Checklist {activeCase ? `(${activeCase.status.toUpperCase()})` : ''}
            </h2>
            {!activeCase && (
              <button
                onClick={() => startEmergencyWorkflow(selectedIncident)}
                className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold"
              >
                Start &amp; Track Case
              </button>
            )}
          </div>

          <div className="space-y-3">
            {currentList.map((item) => {
              const done = Boolean(item.completed);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => (activeCase ? toggleStep(item.id) : startEmergencyWorkflow(selectedIncident))}
                  className={`w-full text-left p-4 rounded-2xl border flex items-start gap-3 transition ${
                    done ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]' : 'bg-[#FAF2EA] border-[#EAD3BE] text-[#172554]'
                  }`}
                >
                  {done ? <CheckSquare size={20} className="text-[#16A34A] shrink-0 mt-0.5" /> : <Square size={20} className="text-[#475569] shrink-0 mt-0.5" />}
                  <span className={`text-xs sm:text-sm font-semibold ${done ? 'line-through' : ''}`}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Evidence Preservation & Bank Contact Guidance */}
        <div className="lg:col-span-5 space-y-5">
          <div className="skin-card p-6 space-y-3">
            <h3 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
              <Camera size={18} className="text-[#2563EB]" /> Evidence Preservation Guide
            </h3>
            <ul className="space-y-2 text-xs text-[#334155]">
              <li>• Save **UTR / Transaction Reference Number**, date, exact time, and debited amount.</li>
              <li>• Take full screenshots of WhatsApp/SMS chats, caller numbers, fake job letters, or QR codes.</li>
              <li>• Do NOT delete banking SMS alerts or email headers—they help cyber police trace fraudsters.</li>
              <li>• Note down the scammer&apos;s UPI ID, bank account number, or URL exactly as displayed.</li>
            </ul>
          </div>

          <div className="skin-card p-6 space-y-3">
            <h3 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
              <ShieldAlert size={18} className="text-[#0D9488]" /> Bank &amp; Wallet Official Contacts
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['SBI Fraud Desk', '1800-11-1109'],
                ['HDFC Bank', '1800-202-6161'],
                ['ICICI Bank', '1800-1080'],
                ['Axis Bank', '1860-419-5555'],
                ['NPCI / UPI Dispute', 'npci.org.in'],
                ['National Cybercrime', '1930']
              ].map(([bank, num]) => (
                <div key={bank} className="p-2.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE]">
                  <div className="font-bold text-[#172554]">{bank}</div>
                  <div className="text-[#2563EB] font-semibold">{num}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
