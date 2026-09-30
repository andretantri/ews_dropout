'use client';

import React, { useState, useEffect, useCallback } from 'react';
import AppLayout from '@/components/AppLayout';
import Icon from '@/components/ui/AppIcon';

interface AuditRow {
  id: string;
  user_id: string | null;
  email: string;
  role: string;
  action: string;
  student_id: string | null;
  nim: string | null;
  detail: string | null;
  created_at: string;
}

const ACTION_LABEL: Record<string, string> = {
  login: 'Login',
  view_profile: 'Lihat Profil',
  predict: 'Prediksi',
};

export default function AuditLogContent() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), pageSize: '20', action, search });
      const res = await fetch(`/api/db/audit?${q}`);
      const json = await res.json();
      if (!res.ok || json?.error) throw new Error(json?.error || `HTTP ${res.status}`);
      setRows(json.rows || []);
      setCount(json.count || 0);
    } catch (e: any) {
      console.log('Audit fetch error:', e?.message);
    } finally {
      setLoading(false);
    }
  }, [page, action, search]);

  useEffect(() => {
    const t = setTimeout(fetchData, search ? 400 : 0);
    return () => clearTimeout(t);
  }, [fetchData]);

  const totalPages = Math.max(1, Math.ceil(count / 20));

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-700 text-foreground">Audit Log</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Pantau siapa yang mengakses & memprediksi — login, lihat profil, prediksi
        </p>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-card p-5">
        <div className="flex items-center gap-2 flex-wrap mb-4">
          <select
            value={action}
            onChange={e => { setAction(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-xs font-500 focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">Semua aktivitas</option>
            <option value="login">Login</option>
            <option value="view_profile">Lihat profil</option>
            <option value="predict">Prediksi</option>
          </select>
          <div className="relative flex-1 min-w-[200px]">
            <Icon name="MagnifyingGlassIcon" size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Cari email, NIM, detail..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-input text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <span className="text-xs text-muted-foreground ml-auto">{count.toLocaleString('id-ID')} aktivitas</span>
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Memuat audit log...</p>
          </div>
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">Belum ada aktivitas tercatat.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {['Waktu', 'Pengguna', 'Role', 'Aktivitas', 'NIM', 'Detail'].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-xs font-600 uppercase tracking-wider text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={`audit-${r.id}`} className="border-b border-border hover:bg-muted/30 transition-colors">
                    <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-4 font-500 text-foreground">{r.email || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-xs font-600 bg-muted text-muted-foreground">{r.role || '—'}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-600 text-foreground">{ACTION_LABEL[r.action] || r.action}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-foreground">{r.nim || '—'}</td>
                    <td className="py-3 px-4 text-xs text-muted-foreground max-w-[280px] truncate" title={r.detail || ''}>{r.detail || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 mt-4">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1.5 rounded-lg border border-border text-xs font-600 disabled:opacity-40 hover:bg-muted/60">← Sebelumnya</button>
            <span className="text-xs text-muted-foreground">{page} / {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="px-3 py-1.5 rounded-lg border border-border text-xs font-600 disabled:opacity-40 hover:bg-muted/60">Berikutnya →</button>
          </div>
        )}
      </div>
    </div>
  );
}
