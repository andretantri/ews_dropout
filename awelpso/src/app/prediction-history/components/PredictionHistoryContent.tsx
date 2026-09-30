'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import { studentService, type RiskLevel } from '@/lib/studentService';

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
};

const PAGE_SIZE = 20;

export default function PredictionHistoryContent() {
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRisk, setFilterRisk] = useState('all');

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
  }, [page, filterRisk]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchData();
  };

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
                      <Link
                        href={`/student-detail?id=${row.student_id}`}
                        title="Lihat detail & riwayat mahasiswa"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-xs font-600 text-primary hover:bg-primary/10 hover:border-primary/30 transition-all"
                      >
                        <Icon name="EyeIcon" size={14} />
                        Detail
                      </Link>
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
    </div>
  );
}
