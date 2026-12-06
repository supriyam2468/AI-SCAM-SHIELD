import React, { useEffect, useState } from 'react';
import { Globe, Flag, ShieldCheck, Network, AlertCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { apiRequest } from '../api/client.js';

export default function CommunityPage() {
  const [feed, setFeed] = useState(null);
  const [indicatorType, setIndicatorType] = useState('url');
  const [indicatorValue, setIndicatorValue] = useState('');
  const [category, setCategory] = useState('Banking / KYC Phishing');
  const [description, setDescription] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadFeed = () => apiRequest('/community/feed').then(setFeed).catch(() => {});

  useEffect(() => {
    loadFeed();
  }, []);

  const submitReport = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      const res = await apiRequest('/community/report', {
        method: 'POST',
        body: JSON.stringify({ indicatorType, indicatorValue, category, description })
      });
      setStatusMsg(res.message);
      setIndicatorValue('');
      setDescription('');
      loadFeed();
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  // Layout nodes nicely into an SVG connection graph
  const nodes = feed?.connectionGraph?.nodes || [];
  const edges = feed?.connectionGraph?.edges || [];
  const positions = {};
  nodes.forEach((n, idx) => {
    const col = n.type === 'category' ? 110 : n.type === 'region' ? 540 : 325;
    const sameColIdx = nodes.slice(0, idx).filter((x) => (x.type === 'category' ? 110 : x.type === 'region' ? 540 : 325) === col).length;
    positions[n.id] = { x: col, y: 45 + sameColIdx * 52 };
  });

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl border border-[#E5CFB9] p-6 sm:p-8 bg-[#F4E5D6]">
        <img src="/images/community-bg.svg" alt="Community Scam Intelligence" className="absolute inset-0 w-full h-full object-cover opacity-80" />
        <div className="relative z-10">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
            <Globe size={28} className="text-[#2563EB]" /> Scam Intelligence &amp; Community Network
          </h1>
          <p className="text-xs sm:text-sm text-[#334155] mt-1">
            Official threat advisories, anonymized community reporting with duplicate detection, and interactive scam indicator connection graphs.
          </p>
        </div>
      </div>

      {/* Policy Banner */}
      <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#93C5FD] text-xs text-[#172554] flex items-center gap-2.5">
        <AlertCircle size={18} className="text-[#2563EB] shrink-0" />
        <span>
          <strong>Fairness Policy:</strong> Community reports remain marked <em>Unverified (Under Review)</em> until verified by a
          moderator. No phone number or individual is publicly labeled fraudulent based on a single unverified submission.
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Submit Community Report */}
        <form onSubmit={submitReport} className="lg:col-span-5 skin-card p-6 space-y-4">
          <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
            <Flag size={18} className="text-[#D97706]" /> Report Suspicious Indicator
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#172554] mb-1">Type</label>
              <select
                value={indicatorType}
                onChange={(e) => setIndicatorType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs font-semibold text-[#172554]"
              >
                <option value="url">Suspicious URL</option>
                <option value="phone">Phone Number</option>
                <option value="email">Email Address</option>
                <option value="upi">UPI ID</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#172554] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs font-semibold text-[#172554]"
              >
                <option>Banking / KYC Phishing</option>
                <option>Fake Job Recruitment</option>
                <option>UPI / Payment Fraud</option>
                <option>Fake Investment</option>
                <option>Online Shopping Scam</option>
                <option>Fake Customer Care</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            required
            value={indicatorValue}
            onChange={(e) => setIndicatorValue(e.target.value)}
            placeholder="e.g., https://fake-kyc-bank.xyz or +9198XXXXXX"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs sm:text-sm text-[#172554]"
          />

          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe how this scam attempted to target you..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs sm:text-sm text-[#172554]"
          />

          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#172554] text-white font-bold text-xs sm:text-sm">
            Submit Report (Auto Duplicate Check)
          </button>

          {statusMsg && (
            <div className="p-3 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] text-xs font-semibold text-[#0D9488]">{statusMsg}</div>
          )}
        </form>

        {/* Scam Connection Graph */}
        <div className="lg:col-span-7 skin-card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
              <Network size={18} className="text-[#0D9488]" /> Scam Connection Graph
            </h2>
            <span className="text-[11px] text-[#475569]">Category ↔ Threat Indicator ↔ Region</span>
          </div>

          <div className="overflow-x-auto bg-[#FAF2EA] rounded-2xl border border-[#EAD3BE] p-2">
            <svg width="650" height="320" className="mx-auto">
              {edges.map((e, idx) => {
                const a = positions[e.from];
                const b = positions[e.to];
                if (!a || !b) return null;
                return <line key={idx} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#CBD5E1" strokeWidth="1.8" />;
              })}
              {nodes.map((n) => {
                const pos = positions[n.id];
                if (!pos) return null;
                const fill =
                  n.type === 'category'
                    ? '#172554'
                    : n.type === 'region'
                    ? '#0D9488'
                    : n.severity === 'critical'
                    ? '#DC2626'
                    : '#2563EB';
                return (
                  <g key={n.id} transform={`translate(${pos.x}, ${pos.y})`}>
                    <rect x="-85" y="-16" width="170" height="32" rx="10" fill={fill} />
                    <text x="0" y="4" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="bold">
                      {n.label.length > 24 ? `${n.label.slice(0, 22)}…` : n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Verified Alerts + Trend Analytics */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 skin-card p-6 space-y-3">
          <h2 className="font-extrabold text-base text-[#172554] flex items-center gap-2">
            <ShieldCheck size={18} className="text-[#16A34A]" /> Verified Community Warning Feed
          </h2>
          <div className="space-y-3">
            {(feed?.verifiedAlerts || []).map((al) => (
              <div key={al.id} className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm text-[#172554]">{al.title}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#DC2626] text-white">{al.severity}</span>
                </div>
                <p className="text-xs text-[#334155]">{al.summary}</p>
                <div className="text-[11px] font-semibold text-[#0D9488]">Tip: {al.prevention_tip}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 skin-card p-6 space-y-4">
          <h2 className="font-extrabold text-base text-[#172554]">Scam Trend Analytics</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={feed?.categoryStats || []}>
                <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalReports" fill="#0D9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase text-[#475569]">Recent Submissions Queue</h3>
            {(feed?.recentReports || []).slice(0, 4).map((r) => (
              <div key={r.id} className="p-2.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] text-xs flex justify-between gap-2">
                <div className="truncate">
                  <span className="font-bold text-[#172554]">{r.category}</span> — {r.indicator_value}
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    r.status === 'verified' ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#FEF3C7] text-[#D97706]'
                  }`}
                >
                  {r.status} ({r.report_count}x)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
