import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, ShieldCheck, Award, AlertTriangle, Download, ArrowRight } from 'lucide-react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis } from 'recharts';
import { apiRequest, downloadScanPdf } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const RISK_COLORS = {
  'High Risk': '#DC2626',
  Suspicious: '#D97706',
  Safe: '#16A34A'
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    apiRequest('/dashboard/summary').then(setSummary).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
            <LayoutDashboard size={28} className="text-[#2563EB]" />
            {user ? `Welcome back, ${user.name}` : 'Personal Safety Dashboard'}
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1">
            Monitor your scan risk distribution, personal safety score, verified community alerts, and protection badges.
          </p>
        </div>
        <Link to="/scanner" className="px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold shadow-sm">
          + New Scam Scan
        </Link>
      </div>

      {/* Top KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="skin-card p-5">
          <div className="text-xs font-bold text-[#475569]">Personal Safety Score</div>
          <div className="text-3xl font-extrabold text-[#0D9488] mt-1">{user?.safety_score ?? 75}/100</div>
          <div className="text-[11px] text-[#475569] mt-1">Grows as you complete learning quizzes &amp; safety checks</div>
        </div>
        <div className="skin-card p-5">
          <div className="text-xs font-bold text-[#475569]">Scam Knowledge Score</div>
          <div className="text-3xl font-extrabold text-[#2563EB] mt-1">{user?.knowledge_score ?? 0} pts</div>
          <div className="text-[11px] text-[#475569] mt-1">Earned in Learning Zone</div>
        </div>
        <div className="skin-card p-5">
          <div className="text-xs font-bold text-[#475569]">Account Security</div>
          <div className="text-lg font-extrabold text-[#16A34A] mt-1 flex items-center gap-1.5">
            <ShieldCheck size={20} />
            {user ? (user.two_factor_enabled ? '2FA Protected' : '2FA Disabled') : 'Guest Mode'}
          </div>
          <div className="text-[11px] text-[#475569] mt-1">{user ? `Role: ${user.role}` : 'Sign in with 2FA to save history'}</div>
        </div>
        <div className="skin-card p-5">
          <div className="text-xs font-bold text-[#475569]">Achievement Badges</div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {(user?.badges?.length ? user.badges : ['Starter Shield']).map((b) => (
              <span key={b} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#172554]">
                <Award size={11} className="text-[#D97706]" /> {b}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="skin-card p-5">
          <h2 className="font-extrabold text-sm text-[#172554] mb-4">Risk Distribution</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={summary?.riskDist || []} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={4}>
                  {(summary?.riskDist || []).map((entry) => (
                    <Cell key={entry.name} fill={RISK_COLORS[entry.name] || '#2563EB'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="skin-card p-5">
          <h2 className="font-extrabold text-sm text-[#172554] mb-4">Top Detected Scam Categories</h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary?.categoryDist || []}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#172554' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Scans & Active Verified Alerts */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 skin-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm text-[#172554]">Recent Scans</h2>
            <Link to="/reports" className="text-xs font-bold text-[#2563EB] flex items-center gap-1">
              View All Reports <ArrowRight size={13} />
            </Link>
          </div>
          <div className="space-y-2.5">
            {(summary?.recentScans || []).map((s) => (
              <div key={s.scanId} className="p-3 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold text-white ${
                        s.riskLevel === 'High Risk' ? 'bg-[#DC2626]' : s.riskLevel === 'Suspicious' ? 'bg-[#D97706]' : 'bg-[#16A34A]'
                      }`}
                    >
                      {s.riskLevel}
                    </span>
                    <span className="text-xs font-bold text-[#172554]">{s.scamCategory}</span>
                    <span className="text-[10px] uppercase text-[#64748B]">{s.inputType}</span>
                  </div>
                  <p className="text-xs text-[#475569] truncate mt-1">{s.preview}</p>
                </div>
                <button
                  onClick={() => downloadScanPdf(s.scanId)}
                  className="p-2 rounded-lg bg-[#FFFDFB] border border-[#DFBE9F] text-[#172554] hover:bg-[#F4E5D6]"
                  title="Download PDF Report"
                >
                  <Download size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 skin-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm text-[#172554] flex items-center gap-1.5">
              <AlertTriangle size={16} className="text-[#D97706]" /> Active Community Alerts
            </h2>
            <Link to="/community" className="text-xs font-bold text-[#2563EB]">
              Intel Feed →
            </Link>
          </div>
          <div className="space-y-2.5">
            {(summary?.activeAlerts || []).map((al) => (
              <div key={al.id} className="p-3 rounded-xl bg-[#FEF2F2]/70 border border-[#FECACA] text-xs">
                <div className="font-bold text-[#172554]">{al.title}</div>
                <div className="text-[#475569] mt-1">{al.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
