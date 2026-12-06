import React, { useEffect, useState } from 'react';
import { Lock, CheckCircle, XCircle, Plus, Trash2, Activity, Users, Database } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState([]);
  const [threats, setThreats] = useState([]);
  const [users, setUsers] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [logs, setLogs] = useState([]);
  const [newThreat, setNewThreat] = useState({ indicatorType: 'domain', value: '', category: 'Banking / KYC Phishing', severity: 'high', description: '' });

  const loadAll = () => {
    apiRequest('/admin/overview').then(setOverview).catch(() => {});
    apiRequest('/admin/reports').then(setReports).catch(() => {});
    apiRequest('/admin/threats').then(setThreats).catch(() => {});
    apiRequest('/admin/feedback').then(setFeedback).catch(() => {});
    apiRequest('/admin/metrics').then(setMetrics).catch(() => {});
    apiRequest('/admin/audit-logs').then(setLogs).catch(() => {});
    if (user?.role === 'admin') {
      apiRequest('/admin/users').then(setUsers).catch(() => {});
    }
  };

  useEffect(() => {
    if (user && (user.role === 'admin' || user.role === 'moderator')) {
      loadAll();
    }
  }, [user]);

  if (!user || (user.role !== 'admin' && user.role !== 'moderator')) {
    return (
      <div className="skin-card p-8 text-center space-y-2 max-w-xl mx-auto">
        <Lock size={34} className="mx-auto text-[#DC2626]" />
        <h1 className="text-xl font-extrabold text-[#172554]">Admin &amp; Moderator Portal Restricted</h1>
        <p className="text-xs text-[#475569]">Sign in as Admin (admin@scamshield.ai) or Moderator (mod@scamshield.ai) via 2FA to access moderation and AI monitoring.</p>
      </div>
    );
  }

  const reviewReport = async (id, action) => {
    await apiRequest(`/admin/reports/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ action, publishAlert: true, severity: 'high' })
    });
    loadAll();
  };

  const addThreat = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/threats', { method: 'POST', body: JSON.stringify(newThreat) });
    setNewThreat({ indicatorType: 'domain', value: '', category: 'Banking / KYC Phishing', severity: 'high', description: '' });
    loadAll();
  };

  const deleteThreat = async (id) => {
    await apiRequest(`/admin/threats/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const updateUser = async (id, patch) => {
    await apiRequest(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    loadAll();
  };

  const markFeedbackReviewed = async (id) => {
    await apiRequest(`/admin/feedback/${id}`, { method: 'PATCH', body: JSON.stringify({ adminNotes: 'Reviewed and queued for calibration' }) });
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
          <Lock size={28} className="text-[#172554]" /> Admin &amp; Moderator Security Portal
        </h1>
        <p className="text-xs sm:text-sm text-[#475569] mt-1">
          Verify community scam reports, manage threat intelligence, review AI accuracy &amp; false positives, and audit platform logs.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Overview & AI Metrics', icon: Activity },
          { id: 'reports', label: `Report Verification (${reports.filter((r) => r.status === 'pending').length})`, icon: CheckCircle },
          { id: 'threats', label: 'Threat Database', icon: Database },
          { id: 'feedback', label: 'False Positives & Feedback', icon: Activity },
          ...(user.role === 'admin' ? [{ id: 'users', label: 'User Management', icon: Users }] : []),
          { id: 'logs', label: 'Audit Logs', icon: Lock }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold ${
                tab === t.id ? 'bg-[#172554] text-white' : 'skin-card text-[#172554]'
              }`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              ['Registered Users', overview?.totalUsers ?? 0],
              ['Total Scans', overview?.totalScans ?? 0],
              ['Pending Reports', overview?.pendingReports ?? 0],
              ['Active Threats', overview?.activeIndicators ?? 0],
              ['Open Feedback', overview?.openFeedback ?? 0],
              ['Emergency Cases', overview?.emergencyCases ?? 0]
            ].map(([label, val]) => (
              <div key={label} className="skin-card p-4">
                <div className="text-[11px] font-bold text-[#475569]">{label}</div>
                <div className="text-2xl font-extrabold text-[#172554] mt-1">{val}</div>
              </div>
            ))}
          </div>

          <div className="skin-card p-6 space-y-3">
            <h2 className="font-extrabold text-base text-[#172554]">Live AI Telemetry (Computed From Real Scans &amp; User Feedback)</h2>
            {!metrics?.history?.length ? (
              <p className="text-xs text-[#475569]">
                No user feedback ratings have been submitted yet ({metrics?.totalScans || 0} scan(s) recorded). Precision, Recall, and F1 metrics appear live once users rate scan results.
              </p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metrics.history}>
                    <XAxis dataKey="model_version" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="precision_score" name="Precision" stroke="#2563EB" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="recall_score" name="Recall" stroke="#0D9488" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="f1_score" name="F1 Score" stroke="#172554" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="skin-card p-6 space-y-3">
          <h2 className="font-extrabold text-base text-[#172554]">Community Report Moderation Queue</h2>
          <div className="space-y-3">
            {reports.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-[#FAF2EA] border border-[#EAD3BE] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[#172554]">{r.category}</span>
                    <span className="px-2 py-0.5 rounded bg-white border text-[10px] font-bold uppercase">{r.indicator_type}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        r.status === 'verified' ? 'bg-[#DCFCE7] text-[#16A34A]' : r.status === 'rejected' ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#FEF3C7] text-[#D97706]'
                      }`}
                    >
                      {r.status} ({r.report_count} reports)
                    </span>
                  </div>
                  <div className="font-bold text-[#2563EB]">{r.indicator_value}</div>
                  <div className="text-[#475569]">{r.description}</div>
                </div>
                {r.status === 'pending' && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => reviewReport(r.id, 'verified')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#16A34A] text-white text-xs font-bold"
                    >
                      <CheckCircle size={14} /> Verify &amp; Publish Alert
                    </button>
                    <button
                      onClick={() => reviewReport(r.id, 'rejected')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold"
                    >
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'threats' && (
        <div className="space-y-5">
          <form onSubmit={addThreat} className="skin-card p-6 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-[#172554] mb-1">Type</label>
              <select
                value={newThreat.indicatorType}
                onChange={(e) => setNewThreat({ ...newThreat, indicatorType: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
              >
                <option value="domain">Domain</option>
                <option value="phone">Phone</option>
                <option value="email">Email</option>
                <option value="upi">UPI ID</option>
                <option value="keyword_pattern">Keyword Pattern</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#172554] mb-1">Indicator Value</label>
              <input
                type="text"
                required
                value={newThreat.value}
                onChange={(e) => setNewThreat({ ...newThreat, value: e.target.value })}
                placeholder="scam-domain.xyz"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#172554] mb-1">Category</label>
              <input
                type="text"
                required
                value={newThreat.category}
                onChange={(e) => setNewThreat({ ...newThreat, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#172554] mb-1">Description</label>
              <input
                type="text"
                required
                value={newThreat.description}
                onChange={(e) => setNewThreat({ ...newThreat, description: e.target.value })}
                placeholder="Reason flagged"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs"
              />
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-1 py-2 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-bold">
              <Plus size={14} /> Add Indicator
            </button>
          </form>

          <div className="skin-card p-6 space-y-2.5">
            {threats.map((t) => (
              <div key={t.id} className="p-3 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-[#172554]">{t.value}</span>{' '}
                  <span className="px-2 py-0.5 rounded bg-white border text-[10px] font-bold">{t.indicator_type}</span>
                  <div className="text-[#475569] mt-0.5">{t.category} — {t.description}</div>
                </div>
                <button onClick={() => deleteThreat(t.id)} className="p-1.5 text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="skin-card p-6 space-y-3">
          <h2 className="font-extrabold text-base text-[#172554]">False Positive &amp; User Feedback Review</h2>
          {feedback.length === 0 ? (
            <p className="text-xs text-[#475569]">No user feedback submitted yet.</p>
          ) : (
            feedback.map((f) => (
              <div key={f.id} className="p-3.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-[#172554]">
                    {f.feedback_type.toUpperCase()} — {f.scam_category} ({f.risk_level})
                  </div>
                  <div className="text-[#475569] truncate max-w-xl">{f.redacted_content}</div>
                </div>
                {f.reviewed ? (
                  <span className="px-2.5 py-1 rounded bg-[#DCFCE7] text-[#16A34A] font-bold">Reviewed</span>
                ) : (
                  <button onClick={() => markFeedbackReviewed(f.id)} className="px-3 py-1.5 rounded-lg bg-[#172554] text-white font-bold">
                    Mark Reviewed
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'users' && user.role === 'admin' && (
        <div className="skin-card p-6 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EAD3BE] text-[#172554]">
                <th className="py-2">Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>2FA</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4E5D6]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 font-bold text-[#172554]">{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      value={u.role}
                      onChange={(e) => updateUser(u.id, { role: e.target.value })}
                      className="px-2 py-1 rounded bg-[#FAF2EA] border border-[#DFBE9F]"
                    >
                      <option value="user">user</option>
                      <option value="family_member">family_member</option>
                      <option value="moderator">moderator</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td>{u.two_factor_enabled ? 'Enabled' : 'Off'}</td>
                  <td>
                    <button
                      onClick={() => updateUser(u.id, { status: u.status === 'active' ? 'suspended' : 'active' })}
                      className={`px-2.5 py-1 rounded font-bold ${
                        u.status === 'active' ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#FEE2E2] text-[#DC2626]'
                      }`}
                    >
                      {u.status}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'logs' && (
        <div className="skin-card p-6 space-y-2">
          <h2 className="font-extrabold text-base text-[#172554]">Admin &amp; Security Audit Logs</h2>
          {logs.map((l) => (
            <div key={l.id} className="p-2.5 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] text-xs flex flex-wrap justify-between gap-2">
              <div>
                <span className="font-bold text-[#172554]">{l.action}</span> by <span className="text-[#2563EB]">{l.actor_email}</span> — {l.details}
              </div>
              <span className="text-[#64748B]">{l.created_at}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
