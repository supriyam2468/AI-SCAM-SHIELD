import React, { useEffect, useState } from 'react';
import { FileText, Search, Download, Trash2, GitCompare } from 'lucide-react';
import { apiRequest, downloadScanPdf } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import ScanResultCard from '../components/ScanResultCard.jsx';

export default function ReportsPage() {
  const { user } = useAuth();
  const [scans, setScans] = useState([]);
  const [riskFilter, setRiskFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [selectedScan, setSelectedScan] = useState(null);
  const [compareIds, setCompareIds] = useState([]);

  const loadScans = () => {
    const params = new URLSearchParams();
    if (riskFilter !== 'All') params.set('risk', riskFilter);
    if (query.trim()) params.set('q', query.trim());
    apiRequest(`/scans?${params.toString()}`).then(setScans).catch(() => {});
  };

  useEffect(() => {
    loadScans();
  }, [riskFilter]);

  const toggleCompare = (id) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 2 ? [prev[1], id] : [...prev, id]
    );
  };

  const handleDelete = async (id) => {
    await apiRequest(`/scans/${id}`, { method: 'DELETE' });
    setScans((prev) => prev.filter((s) => s.scanId !== id));
    if (selectedScan?.scanId === id) setSelectedScan(null);
  };

  const compared = compareIds.map((id) => scans.find((s) => s.scanId === id)).filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] flex items-center gap-2.5">
          <FileText size={28} className="text-[#2563EB]" /> Smart Reports, Scan History &amp; Comparison
        </h1>
        <p className="text-xs sm:text-sm text-[#475569] mt-1">
          Review AI explanations, export PDF evidence reports, compare suspicious messages side-by-side, or delete records anytime.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="skin-card p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search size={15} className="absolute left-3 top-3 text-[#64748B]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadScans()}
            placeholder="Search scans or categories..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs sm:text-sm"
          />
        </div>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#FAF2EA] border border-[#DFBE9F] text-xs font-bold text-[#172554]"
        >
          <option value="All">All Risk Levels</option>
          <option value="High Risk">High Risk</option>
          <option value="Suspicious">Suspicious</option>
          <option value="Safe">Safe</option>
        </select>
        <button onClick={loadScans} className="px-4 py-2 rounded-xl bg-[#172554] text-white text-xs font-bold">
          Filter
        </button>
      </div>

      {/* Comparison Report */}
      {compared.length === 2 && (
        <div className="skin-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm text-[#172554] flex items-center gap-2">
              <GitCompare size={18} className="text-[#0D9488]" /> Side-by-Side Comparison Report
            </h2>
            <button onClick={() => setCompareIds([])} className="text-xs text-[#475569] underline">
              Clear Comparison
            </button>
          </div>
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            {compared.map((c) => (
              <div key={c.scanId} className="p-4 rounded-xl bg-[#FAF2EA] border border-[#EAD3BE] space-y-1.5">
                <div className="font-extrabold text-[#172554]">
                  {c.scamCategory} ({c.riskLevel} — {c.riskScore}/100)
                </div>
                <div className="text-[#475569]">{c.redactedContent.slice(0, 140)}</div>
                <div>Indicators: {c.indicators?.map((i) => i.label).join(', ') || 'None'}</div>
                <div>Manipulation: {c.manipulationTactics?.map((m) => m.tactic).join(', ') || 'None'}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* History List */}
      <div className="space-y-3">
        {scans.length === 0 ? (
          <div className="skin-card p-8 text-center text-sm text-[#475569]">No scans matched your filter.</div>
        ) : (
          scans.map((s) => (
            <div key={s.scanId} className="skin-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white ${
                      s.riskLevel === 'High Risk' ? 'bg-[#DC2626]' : s.riskLevel === 'Suspicious' ? 'bg-[#D97706]' : 'bg-[#16A34A]'
                    }`}
                  >
                    {s.riskLevel} ({s.riskScore}/100)
                  </span>
                  <span className="font-extrabold text-xs sm:text-sm text-[#172554]">{s.scamCategory}</span>
                  <span className="text-[11px] uppercase text-[#64748B]">{s.inputType}</span>
                </div>
                <p className="text-xs text-[#475569] truncate">{s.redactedContent}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => toggleCompare(s.scanId)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold ${
                    compareIds.includes(s.scanId)
                      ? 'bg-[#0D9488] text-white border-[#0D9488]'
                      : 'bg-[#FAF2EA] text-[#172554] border-[#DFBE9F]'
                  }`}
                >
                  {compareIds.includes(s.scanId) ? 'Selected' : 'Compare'}
                </button>
                <button
                  onClick={() => setSelectedScan(selectedScan?.scanId === s.scanId ? null : s)}
                  className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] text-xs font-bold"
                >
                  {selectedScan?.scanId === s.scanId ? 'Hide' : 'Inspect'}
                </button>
                <button
                  onClick={() => downloadScanPdf(s.scanId)}
                  className="p-2 rounded-lg bg-[#172554] text-white"
                  title="Download PDF"
                >
                  <Download size={14} />
                </button>
                {user && (
                  <button
                    onClick={() => handleDelete(s.scanId)}
                    className="p-2 rounded-lg bg-[#FEF2F2] text-[#DC2626]"
                    title="Delete Scan"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {selectedScan && <ScanResultCard result={selectedScan} />}
    </div>
  );
}
