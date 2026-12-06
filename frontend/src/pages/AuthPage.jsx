import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, KeyRound, QrCode, CheckCircle2, UserPlus, LogIn, PhoneCall, Shield } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthPage() {
  const { completeLogin } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [language, setLanguage] = useState('en');

  const [challenge, setChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleStep1 = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const payload = mode === 'register' ? { name, email, password, language } : { email, password };
      const data = await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(payload) });

      if (data.requires2FA) {
        setChallenge(data);
        setOtpCode('');
      } else {
        completeLogin(data.token, data.user);
        navigate('/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/verify-2fa', {
        method: 'POST',
        body: JSON.stringify({ challengeId: challenge.challengeId, code: otpCode })
      });
      completeLogin(data.token, data.user);
      navigate(data.user.role === 'admin' || data.user.role === 'moderator' ? '/admin' : '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-140px)] flex items-center justify-center py-4">
      <div className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] shadow-xl max-w-6xl w-full mx-auto min-h-[600px] bg-[#FAF2EA]">
        {/* Full-bleed Cybersecurity & Anti-Phishing Shield Background Image */}
        <img
          src="/images/login-bg.jpg"
          alt="AI Scam Shield Anti-Phishing and 2FA Protection Background"
          className="absolute inset-0 w-full h-full object-cover object-left"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#FAF2EA]/15 via-[#FAF2EA]/45 to-[#FAF2EA]/90 pointer-events-none" />

        <div className="relative z-10 grid lg:grid-cols-12 min-h-[600px] items-center">
          {/* Left Showcase Over Background Artwork */}
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between h-full">
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-[#FFFDFB]/90 backdrop-blur-sm border border-[#DFBE9F] text-xs font-extrabold text-[#172554] shadow-sm">
              <Shield size={14} className="text-[#2563EB]" />
              AI Scam Shield • 2FA Protected Access
            </div>

            <div className="mt-48 lg:mt-64 space-y-3 bg-[#FFFDFB]/85 backdrop-blur-md p-5 rounded-2xl border border-[#E5CFB9] shadow-sm">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#0D9488]">
                Detect. Explain. Prevent. Protect.
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#172554]">
                Intelligent Digital Fraud Defense
              </h1>
              <div className="grid sm:grid-cols-2 gap-2 text-xs font-semibold text-[#172554]">
                <div className="flex items-center gap-1.5">
                  <Lock size={14} className="text-[#2563EB]" /> Mandatory 2FA TOTP Security
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#16A34A]" /> Multilingual EN / ಕನ್ನಡ / हिंदी
                </div>
              </div>
              <div className="pt-2 border-t border-[#EAD3BE] text-xs text-[#334155] flex items-center gap-2">
                <PhoneCall size={14} className="text-[#DC2626] shrink-0" />
                <span>
                  Urgent Fraud Helpline: <strong className="text-[#DC2626]">1930</strong> •{' '}
                  <a href="https://cybercrime.gov.in" target="_blank" rel="noreferrer" className="text-[#2563EB] underline font-bold">
                    cybercrime.gov.in
                  </a>
                </span>
              </div>
            </div>
          </div>

          {/* Right Translucent Auth & 2FA Card */}
          <div className="lg:col-span-6 p-6 sm:p-8">
            <div className="bg-[#FFFDFB]/95 backdrop-blur-md rounded-2xl border border-[#E5CFB9] shadow-lg p-6 sm:p-8 space-y-5">
              {!challenge ? (
                <>
                  <div className="flex gap-2 p-1 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError('');
                      }}
                      className={`flex-1 py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                        mode === 'login' ? 'bg-[#172554] text-white' : 'text-[#475569]'
                      }`}
                    >
                      <LogIn size={15} /> Sign In (2FA)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError('');
                      }}
                      className={`flex-1 py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                        mode === 'register' ? 'bg-[#172554] text-white' : 'text-[#475569]'
                      }`}
                    >
                      <UserPlus size={15} /> Register + Setup 2FA
                    </button>
                  </div>

                  <form onSubmit={handleStep1} className="space-y-4">
                    {mode === 'register' && (
                      <div>
                        <label className="block text-xs font-bold text-[#172554] mb-1">Full Name</label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-sm text-[#172554]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-[#172554] mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@domain.com"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-sm text-[#172554]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#172554] mb-1">Password</label>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-sm text-[#172554]"
                      />
                    </div>

                    {mode === 'register' && (
                      <div>
                        <label className="block text-xs font-bold text-[#172554] mb-1">Preferred Explanation Language</label>
                        <select
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-sm text-[#172554]"
                        >
                          <option value="en">English</option>
                          <option value="kn">ಕನ್ನಡ (Kannada)</option>
                          <option value="hi">हिंदी (Hindi)</option>
                        </select>
                      </div>
                    )}

                    {error && (
                      <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-semibold text-[#DC2626]">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-sm shadow transition"
                    >
                      {loading
                        ? 'Verifying...'
                        : mode === 'register'
                        ? 'Create Account & Generate 2FA Secret →'
                        : 'Continue to 2FA Verification →'}
                    </button>
                  </form>
                </>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-[#0D9488] font-extrabold text-sm">
                    <KeyRound size={20} />
                    Step 2: Two-Factor Authentication Verification
                  </div>
                  <p className="text-xs text-[#475569]">{challenge.message}</p>

                  {challenge.isSetup && challenge.qrDataUrl && (
                    <div className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#DFBE9F] flex flex-col sm:flex-row items-center gap-4">
                      <img
                        src={challenge.qrDataUrl}
                        alt="2FA Authenticator QR"
                        className="w-32 h-32 rounded-xl border border-[#EAD3BE] bg-white p-1"
                      />
                      <div className="space-y-2 text-xs">
                        <div className="font-bold text-[#172554] flex items-center gap-1.5">
                          <QrCode size={14} className="text-[#2563EB]" /> Scan with Google Authenticator / Authy
                        </div>
                        <div className="text-[#475569]">
                          Manual Key:{' '}
                          <code className="px-1.5 py-0.5 rounded bg-white border font-bold text-[#172554]">
                            {challenge.manualSecret}
                          </code>
                        </div>
                        <p className="text-[11px] text-[#475569]">
                          Enter the 6-digit TOTP from your Authenticator app or one of the backup codes below.
                        </p>
                      </div>
                    </div>
                  )}

                  {challenge.isSetup && challenge.backupCodes && (
                    <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs">
                      <div className="font-bold text-[#172554] mb-1">
                        Store These Single-Use Backup Recovery Codes Safely:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {challenge.backupCodes.map((c) => (
                          <code key={c} className="px-2 py-0.5 rounded bg-white border border-[#86EFAC] font-bold text-[#16A34A]">
                            {c}
                          </code>
                        ))}
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleVerify2FA} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#172554] mb-1">
                        Enter 6-Digit Authenticator TOTP or Backup Recovery Code
                      </label>
                      <input
                        type="text"
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="6-digit code or SHLD-XXXX"
                        className="w-full px-4 py-3 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-base font-bold tracking-widest text-center text-[#172554]"
                      />
                    </div>

                    {error && (
                      <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-xs font-semibold text-[#DC2626]">
                        {error}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setChallenge(null)}
                        className="px-4 py-3 rounded-xl bg-[#F4E5D6] text-[#172554] font-bold text-xs"
                      >
                        ← Back
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-bold text-sm flex items-center justify-center gap-2 shadow"
                      >
                        <CheckCircle2 size={18} />
                        {loading ? 'Verifying 2FA...' : 'Verify 2FA & Sign In'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
