import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings, Lock, QrCode, RefreshCw, Trash2, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function SettingsPage() {
  const { user, language, setLanguage, elderlyMode, toggleElderlyMode, refreshUser } = useAuth();
  const [twoFaInfo, setTwoFaInfo] = useState(null);
  const [disableCode, setDisableCode] = useState('');
  const [privacyFirst, setPrivacyFirst] = useState(true);
  const [retentionDays, setRetentionDays] = useState(90);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (user) {
      setPrivacyFirst(user.privacy_first);
      setRetentionDays(user.retention_days || 90);
      apiRequest('/auth/2fa/setup', { method: 'POST', body: JSON.stringify({ regenerate: false }) })
        .then(setTwoFaInfo)
        .catch(() => {});
    }
  }, [user]);

  if (!user) {
    return (
      <div className="skin-card p-8 text-center space-y-3 max-w-xl mx-auto">
        <Lock size={34} className="mx-auto text-[#2563EB]" />
        <h1 className="text-xl font-extrabold text-[#172554]">Sign in with 2FA to Manage Security &amp; Privacy Settings</h1>
        <Link to="/auth" className="inline-block px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold">
          Open 2FA Login →
        </Link>
      </div>
    );
  }

  const regenerate2FA = async () => {
    const res = await apiRequest('/auth/2fa/setup', { method: 'POST', body: JSON.stringify({ regenerate: true }) });
    setTwoFaInfo(res);
    setStatusMsg('Generated new 2FA secret and fresh backup recovery codes.');
  };

  const toggle2FA = async () => {
    try {
      const next = !twoFaInfo?.two_factor_enabled;
      const res = await apiRequest('/auth/2fa/toggle', {
        method: 'POST',
        body: JSON.stringify({ enabled: next, verificationCode: disableCode })
      });
      setTwoFaInfo((prev) => ({ ...prev, two_factor_enabled: res.two_factor_enabled }));
      setDisableCode('');
      setStatusMsg(`Two-Factor Authentication is now ${res.two_factor_enabled ? 'ENABLED' : 'DISABLED'}.`);
      refreshUser();
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const savePrivacy = async () => {
    await apiRequest('/auth/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ privacy_first: privacyFirst, retention_days: Number(retentionDays) })
    });
    setStatusMsg('Privacy & data retention settings saved.');
    refreshUser();
  };

  const purgeHistory = async () => {
    const res = await apiRequest('/scans', { method: 'DELETE' });
    setStatusMsg(`Deleted ${res.deletedCount} scan record(s) from your account history.`);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
          <Settings size={28} className="text-[#2563EB]" /> Settings, Privacy &amp; 2FA Security
        </h1>
        <p className="text-xs sm:text-sm text-[#475569] mt-1">Manage Two-Factor Authentication, PII redaction, retention days, and accessibility.</p>
      </div>

      {statusMsg && <div className="p-3 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-xs font-bold text-[#0D9488]">{statusMsg}</div>}

      {/* 2FA Management */}
      <div className="skin-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
            <ShieldCheck size={20} className="text-[#16A34A]" /> Two-Factor Authentication (2FA)
          </h2>
          <span
            className={`px-3 py-1 rounded-full text-xs font-extrabold ${
              twoFaInfo?.two_factor_enabled ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#FEE2E2] text-[#DC2626]'
            }`}
          >
            {twoFaInfo?.two_factor_enabled ? '2FA ACTIVE' : '2FA OFF'}
          </span>
        </div>

        {twoFaInfo && (
          <div className="grid sm:grid-cols-12 gap-4 items-center p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE]">
            <div className="sm:col-span-4 flex justify-center">
              <img src={twoFaInfo.qrDataUrl} alt="Authenticator QR" className="w-36 h-36 rounded-xl bg-white p-1.5 border border-[#DFBE9F]" />
            </div>
            <div className="sm:col-span-8 space-y-2 text-xs">
              <div className="font-bold text-[#172554] flex items-center gap-1.5">
                <QrCode size={15} className="text-[#2563EB]" /> Authenticator App Secret &amp; Live Code
              </div>
              <div>
                Secret: <code className="px-2 py-0.5 rounded bg-white border font-bold">{twoFaInfo.manualSecret}</code>
              </div>
              <div>
                Current TOTP: <strong className="text-[#0D9488]">{twoFaInfo.currentTotpPreview}</strong>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {twoFaInfo.backupCodes?.map((c) => (
                  <code key={c} className="px-2 py-0.5 rounded bg-white border border-[#86EFAC] font-bold text-[#16A34A]">
                    {c}
                  </code>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  onClick={regenerate2FA}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#172554] text-white font-bold"
                >
                  <RefreshCw size={13} /> Regenerate Secret &amp; Backup Codes
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {twoFaInfo?.two_factor_enabled && (
            <input
              type="text"
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value)}
              placeholder="Current 6-digit TOTP to disable"
              className="px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
            />
          )}
          <button
            onClick={toggle2FA}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${
              twoFaInfo?.two_factor_enabled ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#16A34A] text-white'
            }`}
          >
            {twoFaInfo?.two_factor_enabled ? 'Disable 2FA' : 'Enable 2FA'}
          </button>
        </div>
      </div>

      {/* Privacy & Accessibility */}
      <div className="skin-card p-6 space-y-4">
        <h2 className="font-extrabold text-base text-[#172554]">Privacy-First Controls &amp; Preferences</h2>

        <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] text-xs sm:text-sm font-semibold text-[#172554] cursor-pointer">
          <span>Privacy-First Scan (Auto-redact phone, email, Aadhaar, PAN before storage)</span>
          <input type="checkbox" checked={privacyFirst} onChange={(e) => setPrivacyFirst(e.target.checked)} className="accent-[#0D9488]" />
        </label>

        <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] text-xs sm:text-sm font-semibold text-[#172554] cursor-pointer">
          <span>Elderly-Friendly Large Interface</span>
          <input type="checkbox" checked={elderlyMode} onChange={toggleElderlyMode} className="accent-[#0D9488]" />
        </label>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#172554] mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs font-bold"
            >
              <option value="en">English (EN)</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#172554] mb-1">Scan Data Retention (Days)</label>
            <select
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs font-bold"
            >
              <option value={7}>7 Days</option>
              <option value={30}>30 Days</option>
              <option value={90}>90 Days</option>
              <option value={180}>180 Days</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button onClick={savePrivacy} className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold">
            Save Privacy Settings
          </button>
          <button
            onClick={purgeHistory}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FEF2F2] text-[#DC2626] border border-[#FCA5A5] text-xs font-bold"
          >
            <Trash2 size={14} /> Delete All My Scan History
          </button>
        </div>
      </div>
    </div>
  );
}
