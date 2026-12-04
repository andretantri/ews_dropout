'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import PredictionDetailView from '@/components/PredictionDetailView';
import { studentService, type RiskLevel } from '@/lib/studentService';
import { getModelInfo } from '@/lib/apiService';
import { toast } from 'sonner';

type Row = {
  id: string;
  student_id: string;
  tanggal: string;
  probability: number;
  risk_level: RiskLevel;
  prediction: string;
  model_version: string;
  student_nim?: string;
  student_nama?: string;
  program_studi?: string;
  angkatan?: string;
  created_at?: string;
};

const PAGE_SIZE = 20;

function formatProcessedAt(row: Row): string {
  const raw = row.created_at || row.tanggal;
  if (!raw) return '—';
  // tanggal DB: YYYY-MM-DD ; created_at: datetime
  const d = new Date(raw.includes('T') || raw.includes(' ') ? raw : `${raw}T09:40:00`);
  if (isNaN(d.getTime())) return row.tanggal || '—';
  try {
    return d.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return row.tanggal || '—';
  }
}

export default function PredictionHistoryContent() {
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRisk, setFilterRisk] = useState('all');
  const [mounted, setMounted] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Detail modal — layout sama seperti desain /prediction-result
  const [selected, setSelected] = useState<Row | null>(null);
  const [selectedAngkatan, setSelectedAngkatan] = useState<string>('');
  const [recActions, setRecActions] = useState<Record<RiskLevel, { title: string; actions: string[] }> | null>(null);
  const [weights, setWeights] = useState<{ NB: number; KNN: number; DT: number } | null>(null);
  const [threshold, setThreshold] = useState<number | null>(null);

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { rows: data, count: total } = await studentService.getPredictionHistory(page, PAGE_SIZE, filterRisk, search);
      setRows(data as Row[]);
      setCount(total);
    } catch (err: unknown) {
      console.log('PredictionHistory fetch error:', (err as { message?: string }).message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filterRisk]);

  useEffect(() => {
    setMounted(true);
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    studentService.getRecommendedActions().then(setRecActions).catch(() => {});
    getModelInfo()
      .then(info => {
        if (info?.weights) setWeights(info.weights);
        if (typeof info?.threshold === 'number') setThreshold(info.threshold);
      })
      .catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    // fetch ulang dengan search terbaru (tunggu state page)
    setLoading(true);
    studentService
      .getPredictionHistory(1, PAGE_SIZE, filterRisk, search)
      .then(({ rows: data, count: total }) => {
        setRows(data as Row[]);
        setCount(total);
      })
      .catch(err => console.log('PredictionHistory search error:', err?.message))
      .finally(() => setLoading(false));
  };

  const openDetail = async (row: Row) => {
    setSelected(row);
    setSelectedAngkatan(row.angkatan || '');
    // Lengkapi angkatan bila belum ada di join
    if (!row.angkatan && row.student_id) {
      try {
        const profile = await studentService.getStudentProfile(row.student_id);
        if (profile?.student?.angkatan) setSelectedAngkatan(profile.student.angkatan);
      } catch {
        // abaikan — fallback '—'
      }
    }
  };

  const deletePrediction = async (row: Row) => {
    if (!window.confirm(`Hapus riwayat prediksi untuk ${row.student_nama || row.student_nim || 'mahasiswa ini'}?`)) {
      return;
    }

    setDeletingId(row.id);
    try {
      const response = await fetch(`/api/db/predictions/${encodeURIComponent(row.id)}`, {
        method: 'DELETE',
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Gagal menghapus riwayat prediksi');

      toast.success('Riwayat prediksi berhasil dihapus');
      if (selected?.id === row.id) setSelected(null);

      const query = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        risk: filterRisk,
        search,
      });
      const refreshResponse = await fetch(`/api/db/predictions?${query}`);
      const refreshed = await refreshResponse.json();
      if (!refreshResponse.ok) throw new Error(refreshed.error || 'Gagal memuat ulang History');
      const data = refreshed.rows as Row[];
      const total = Number(refreshed.count) || 0;
      const nextPage = Math.max(1, Math.min(page, Math.ceil(total / PAGE_SIZE) || 1));
      setCount(total);
      if (nextPage !== page) setPage(nextPage);
      else setRows(data as Row[]);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Kesalahan saat menghapus riwayat';
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  const selectedProb01 = selected ? Math.min(1, Math.max(0, Number(selected.probability) / 100)) : 0;
  const selectedRecs = selected && recActions ? recActions[selected.risk_level]?.actions || [] : [];

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-700 text-foreground">History Prediksi</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {count > 0
              ? `${count.toLocaleString('id-ID')} riwayat prediksi tersimpan`
              : 'Semua hasil prediksi yang pernah dijalankan model AWEL-PSO'}
          </p>
        </div>
        <Link
          href="/student-prediction-form"
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 transition-all active:scale-95 shadow-sm"
        >
          <Icon name="PlusIcon" size={16} className="text-primary-foreground" />
          <span>Prediksi Baru</span>
        </Link>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-card p-4">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Icon name="MagnifyingGlassIcon" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari NIM atau nama mahasiswa..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
            />
          </div>
          <select
            value={filterRisk}
            onChange={e => { setFilterRisk(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
          >
            <option value="all">Semua Risiko</option>
            <option value="High Risk">High Risk</option>
            <option value="Medium Risk">Medium Risk</option>
            <option value="Low Risk">Low Risk</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 transition-all"
          >
            Cari
          </button>
        </form>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Tanggal', 'NIM', 'Nama', 'Program Studi', 'Probabilitas', 'Risk Level', 'Prediksi', 'Model', 'Aksi'].map(h => (
                  <th key={h} className="py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      <p className="text-sm text-muted-foreground">Memuat riwayat prediksi...</p>
                    </div>
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center">
                    <Icon name="ClockIcon" size={40} className="text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-600 text-foreground">Belum ada riwayat prediksi tersimpan</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Jalankan prediksi baru — hasilnya otomatis tercatat di sini
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={row.id} className={`border-b border-border transition-colors ${idx % 2 === 0 ? 'bg-card' : 'bg-muted/10'} hover:bg-primary/5`}>
                    <td className="py-3 px-4 text-muted-foreground text-xs whitespace-nowrap">{row.tanggal}</td>
                    <td className="py-3 px-4 font-mono text-xs font-600 text-foreground">{row.student_nim || '—'}</td>
                    <td className="py-3 px-4 font-600 text-foreground">{row.student_nama || '—'}</td>
                    <td className="py-3 px-4 text-muted-foreground text-xs max-w-[140px] truncate">{row.program_studi || '—'}</td>
                    <td className="py-3 px-4 font-700 font-tabular text-foreground">{Number(row.probability).toFixed(2)}%</td>
                    <td className="py-3 px-4"><RiskBadge level={row.risk_level} size="sm" /></td>
                    <td className="py-3 px-4">
                      <span className={`text-sm font-600 ${row.prediction === 'Dropout' ? 'text-risk-high' : 'text-risk-low'}`}>
                        {row.prediction}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-muted-foreground">{row.model_version}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openDetail(row)}
                          title="Lihat detail hasil prediksi"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90 transition-all active:scale-95"
                        >
                          <Icon name="EyeIcon" size={14} />
                          Detail
                        </button>
                        <Link
                          href={`/student-detail?id=${row.student_id}`}
                          title="Lihat profil mahasiswa"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-xs font-600 text-muted-foreground hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all"
                        >
                          <Icon name="UserIcon" size={14} />
                        </Link>
                        <button
                          onClick={() => deletePrediction(row)}
                          disabled={deletingId === row.id}
                          aria-label={`Hapus riwayat prediksi ${row.student_nama || row.student_nim || ''}`}
                          title="Hapus riwayat prediksi"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-600 hover:bg-rose-500/10 transition-all disabled:opacity-50"
                        >
                          <Icon name={deletingId === row.id ? 'ArrowPathIcon' : 'TrashIcon'} size={14} className={deletingId === row.id ? 'animate-spin' : ''} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border flex-wrap gap-3">
          <span className="text-xs text-muted-foreground">
            Halaman {page} dari {totalPages.toLocaleString('id-ID')} · Total {count.toLocaleString('id-ID')} prediksi
          </span>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(1)} disabled={page === 1} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              <Icon name="ChevronDoubleLeftIcon" size={14} className="text-muted-foreground" />
            </button>
            <button onClick={() => setPage(p => Math.max(p - 1, 1))} disabled={page === 1} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              <Icon name="ChevronLeftIcon" size={14} className="text-muted-foreground" />
            </button>
            <span className="px-3 text-xs font-600 text-foreground">{page} / {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(p + 1, totalPages))} disabled={page === totalPages} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              <Icon name="ChevronRightIcon" size={14} className="text-muted-foreground" />
            </button>
            <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              <Icon name="ChevronDoubleRightIcon" size={14} className="text-muted-foreground" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal detail — desain sama seperti /prediction-result pada gambar */}
      {mounted && selected && createPortal(
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-[#f0f4f8] w-full max-w-4xl rounded-2xl border border-border shadow-2xl my-6 p-5 sm:p-7 animate-scale-up"
            onClick={e => e.stopPropagation()}
          >
            <PredictionDetailView
              studentNama={selected.student_nama || '—'}
              studentNim={selected.student_nim || '—'}
              programStudi={selected.program_studi || '—'}
              angkatan={selectedAngkatan || '—'}
              probability01={selectedProb01}
              riskLevel={selected.risk_level}
              prediction={selected.prediction}
              modelVersion={selected.model_version}
              processedAt={formatProcessedAt(selected)}
              recommendations={selectedRecs}
              weights={weights}
              threshold={threshold ?? 0.5}
              studentId={selected.student_id}
              onClose={() => setSelected(null)}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
