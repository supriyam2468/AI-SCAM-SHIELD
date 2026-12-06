import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Shield, UserPlus, BellRing, Trash2, Accessibility, Baby } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function FamilyPage() {
  const { user, elderlyMode, toggleElderlyMode } = useAuth();
  const [familyData, setFamilyData] = useState(null);
  const [groupName, setGroupName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [contact, setContact] = useState({ name: '', relation: '', phone: '', email: '' });
  const [msg, setMsg] = useState('');

  const loadFamily = () => {
    if (!user) return;
    apiRequest('/family').then(setFamilyData).catch(() => {});
  };

  useEffect(() => {
    loadFamily();
  }, [user]);

  const createGroup = async (e) => {
    e.preventDefault();
    await apiRequest('/family/group', { method: 'POST', body: JSON.stringify({ name: groupName }) });
    setGroupName('');
    loadFamily();
  };

  const joinGroup = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/family/join', { method: 'POST', body: JSON.stringify({ inviteCode }) });
      setInviteCode('');
      loadFamily();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const updateConsent = async (field) => {
    if (!familyData?.group) return;
    const nextHigh = field === 'high' ? !familyData.group.share_high_risk_alerts : Boolean(familyData.group.share_high_risk_alerts);
    const nextDigest = field === 'digest' ? !familyData.group.share_weekly_digest : Boolean(familyData.group.share_weekly_digest);
    await apiRequest('/family/consent', {
      method: 'PATCH',
      body: JSON.stringify({ share_high_risk_alerts: nextHigh, share_weekly_digest: nextDigest })
    });
    loadFamily();
  };

  const addContact = async (e) => {
    e.preventDefault();
    await apiRequest('/family/contacts', { method: 'POST', body: JSON.stringify(contact) });
    setContact({ name: '', relation: '', phone: '', email: '' });
    loadFamily();
  };

  const deleteContact = async (id) => {
    await apiRequest(`/family/contacts/${id}`, { method: 'DELETE' });
    loadFamily();
  };

  const sendBroadcast = async () => {
    const res = await apiRequest('/family/emergency-broadcast', {
      method: 'POST',
      body: JSON.stringify({ note: 'I received a suspicious message/call and need a quick family safety check.' })
    });
    setMsg(res.message);
  };

  return (
    <div className="space-y-8">
      {/* Banner with family-bg.jpg */}
      <div className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] shadow bg-[#FAF2EA]">
        <img src="/images/family-bg.jpg" alt="Family Guardian Protection" className="absolute inset-0 w-full h-full object-cover opacity-45" />
        <div className="relative z-10 bg-gradient-to-r from-[#FAF2EA]/95 to-[#FAF2EA]/75 p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
              <Users size={28} className="text-[#0D9488]" /> Family Guardian &amp; Trusted Protection
            </h1>
            <p className="text-xs sm:text-sm text-[#334155]">
              Protect parents, grandparents, and children with consent-based high-risk alerts, trusted emergency contacts, and an
              Elderly-Friendly large interface.
            </p>
          </div>
          <button
            onClick={toggleElderlyMode}
            className={`inline-flex items-center gap-2 px-4 py-3 rounded-2xl text-xs sm:text-sm font-extrabold shadow ${
              elderlyMode ? 'bg-[#0D9488] text-white' : 'bg-[#FFFDFB] border border-[#DFBE9F] text-[#172554]'
            }`}
          >
            <Accessibility size={18} />
            {elderlyMode ? 'Elderly-Friendly UI: ACTIVE' : 'Enable Elderly-Friendly UI'}
          </button>
        </div>
      </div>

      {!user ? (
        <div className="skin-card p-8 text-center space-y-3">
          <Shield size={36} className="mx-auto text-[#2563EB]" />
          <h2 className="text-lg font-extrabold text-[#172554]">Sign in with 2FA to Manage Family Guardian</h2>
          <p className="text-xs sm:text-sm text-[#475569]">
            Create a Family Shield group or join one using an invite code to share consent-based high-risk alerts.
          </p>
          <Link to="/auth" className="inline-block px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold">
            Go to 2FA Login →
          </Link>
        </div>
      ) : (
        <>
          {msg && <div className="p-3 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-xs font-bold text-[#0D9488]">{msg}</div>}

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Family Group & Consent */}
            <div className="lg:col-span-6 skin-card p-6 space-y-4">
              <h2 className="font-extrabold text-base text-[#172554]">Family Safety Group</h2>
              {familyData?.group ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE] flex items-center justify-between">
                    <div>
                      <div className="font-extrabold text-base text-[#172554]">{familyData.group.name}</div>
                      <div className="text-xs text-[#475569]">
                        Invite Code: <code className="font-bold text-[#2563EB]">{familyData.group.invite_code}</code>
                      </div>
                    </div>
                    <button
                      onClick={sendBroadcast}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold shadow-sm"
                    >
                      <BellRing size={14} /> Alert Family Now
                    </button>
                  </div>

                  {/* Consent Controls */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase text-[#475569]">Consent-Based Alert Sharing</div>
                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] text-xs font-semibold text-[#172554] cursor-pointer">
                      <span>Share High-Risk Scam Warnings with Family Members</span>
                      <input
                        type="checkbox"
                        checked={Boolean(familyData.group.share_high_risk_alerts)}
                        onChange={() => updateConsent('high')}
                        className="accent-[#0D9488]"
                      />
                    </label>
                    <label className="flex items-center justify-between p-3 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] text-xs font-semibold text-[#172554] cursor-pointer">
                      <span>Weekly Family Digital Hygiene Digest</span>
                      <input
                        type="checkbox"
                        checked={Boolean(familyData.group.share_weekly_digest)}
                        onChange={() => updateConsent('digest')}
                        className="accent-[#0D9488]"
                      />
                    </label>
                  </div>

                  {/* Members */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase text-[#475569]">Connected Members ({familyData.members?.length || 0})</div>
                    {(familyData.members || []).map((m) => (
                      <div key={m.id} className="p-3 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold text-[#172554]">{m.name}</div>
                          <div className="text-[#475569]">{m.email}</div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB] font-bold">
                          Safety {m.safety_score}/100
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <form onSubmit={createGroup} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="New family group name"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
                    />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-[#172554] text-white text-xs font-bold">
                      Create Group
                    </button>
                  </form>
                  <form onSubmit={joinGroup} className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="Enter invite code (e.g., SHARMA-SAFE-26)"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
                    />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-bold">
                      Join
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Trusted Contacts */}
            <div className="lg:col-span-6 skin-card p-6 space-y-4">
              <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
                <UserPlus size={18} className="text-[#2563EB]" /> Trusted Emergency Contacts
              </h2>
              <form onSubmit={addContact} className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={contact.name}
                  onChange={(e) => setContact({ ...contact, name: e.target.value })}
                  placeholder="Contact Name"
                  className="px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
                />
                <input
                  type="text"
                  required
                  value={contact.relation}
                  onChange={(e) => setContact({ ...contact, relation: e.target.value })}
                  placeholder="Relation (e.g., Father)"
                  className="px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
                />
                <input
                  type="text"
                  required
                  value={contact.phone}
                  onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                  placeholder="Phone Number"
                  className="px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
                />
                <input
                  type="email"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  placeholder="Email (optional)"
                  className="px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
                />
                <button type="submit" className="col-span-2 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold">
                  + Add Trusted Contact
                </button>
              </form>

              <div className="space-y-2">
                {(familyData?.contacts || []).map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#172554]">
                        {c.name} <span className="text-[#0D9488]">({c.relation})</span>
                      </div>
                      <div className="text-[#475569]">{c.phone} {c.email ? `• ${c.email}` : ''}</div>
                    </div>
                    <button onClick={() => deleteContact(c.id)} className="p-1.5 text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Child Digital Safety Education */}
          <div className="skin-card p-6 space-y-3">
            <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
              <Baby size={18} className="text-[#D97706]" /> Child &amp; Student Digital Safety Guide
            </h2>
            <div className="grid sm:grid-cols-3 gap-4 text-xs text-[#334155]">
              <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE]">
                <div className="font-bold text-[#172554] mb-1">1. Free Game Currency &amp; Skins Traps</div>
                Never enter a parent&apos;s UPI PIN or card CVV on third-party sites promising free Robux, UC, or diamonds.
              </div>
              <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE]">
                <div className="font-bold text-[#172554] mb-1">2. Fake Scholarship &amp; Internship Fees</div>
                Real scholarships and college internships do not ask students to pay a refundable registration deposit.
              </div>
              <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE]">
                <div className="font-bold text-[#172554] mb-1">3. Pause &amp; Ask a Trusted Adult</div>
                If someone pressures you to keep a chat or payment secret, pause immediately and verify with family.
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
