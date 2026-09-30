'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import Icon from '@/components/ui/AppIcon';
import { DataTable } from '@/components/ui/DataTable';
import { FALLBACK_PRODI as PRODI_MAP } from '@/lib/reference';
import { studentService, type DatasetRow } from '@/lib/studentService';

interface DatasetTableProps {
  refreshKey: number;
}

export default function DatasetTable({ refreshKey }: DatasetTableProps) {
  const [rows, setRows] = useState<DatasetRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState({ total: 0, dropout: 0, graduate: 0 });
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [loading, setLoading] = useState(true);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // Pagination server-side: bisa menelusuri seluruh 3630 data
      const [{ rows: data, count: total }, s] = await Promise.all([
        studentService.getDatasetRows(page, pageSize, statusFilter),
        studentService.getDatasetStats(),
      ]);
      setRows(data);
      setTotalCount(total);
      setStats({ total: s.total, dropout: s.dropout, graduate: s.graduate });
    } catch (err: unknown) {
      const e = err as { message?: string };
      console.log('DatasetTable fetch error:', e.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, pageSize, refreshKey]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns = useMemo<ColumnDef<DatasetRow>[]>(
    () => [
      {
        id: 'index',
        header: '#',
        cell: info => <span className="font-tabular text-muted-foreground">{(page - 1) * pageSize + info.row.index + 1}</span>,
        enableSorting: false,
      },
      {
        accessorKey: 'program_studi',
        header: 'Program Studi',
        cell: info => {
          const val = info.getValue() as number;
          return <span className="font-600 text-foreground">{PRODI_MAP[val] || `Prodi ${val || '-'}`}</span>;
        },
      },
      {
        accessorKey: 'jenis_kelamin',
        header: 'Gender',
        cell: info => {
          const val = info.getValue() as number;
          return (
            <span className="font-500">
              {val === 1 ? '♂ Laki-laki' : val === 0 ? '♀ Perempuan' : '—'}
            </span>
          );
        },
      },
      {
        accessorKey: 'usia_saat_masuk_kuliah',
        header: 'Usia Masuk',
        cell: info => <span className="font-tabular">{info.getValue() as number ?? '—'}</span>,
      },
      {
        accessorKey: 'status_beasiswa',
        header: 'Beasiswa',
        cell: info => {
          const val = info.getValue() as number;
          return (
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-600 ${
                val === 1
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {val === 1 ? 'Penerima' : 'Tidak'}
            </span>
          );
        },
      },
      {
        accessorKey: 'nilai_akademik_semester_1',
        header: 'Nilai Sem 1',
        cell: info => {
          const val = info.getValue() as number;
          return <span className="font-tabular font-600">{val != null ? Number(val).toFixed(2) : '—'}</span>;
        },
      },
      {
        accessorKey: 'nilai_akademik_semester_2',
        header: 'Nilai Sem 2',
        cell: info => {
          const val = info.getValue() as number;
          return <span className="font-tabular font-600">{val != null ? Number(val).toFixed(2) : '—'}</span>;
        },
      },
      {
        accessorKey: 'motivasi_belajar',
        header: 'Motivasi',
        cell: info => {
          const val = info.getValue() as number;
          return <span className="font-tabular">{val != null ? Number(val).toFixed(2) : '—'}</span>;
        },
      },
      {
        accessorKey: 'stres_akademik',
        header: 'Stres',
        cell: info => {
          const val = info.getValue() as number;
          return <span className="font-tabular">{val != null ? Number(val).toFixed(2) : '—'}</span>;
        },
      },
      {
        accessorKey: 'niat_berhenti_kuliah',
        header: 'Niat Berhenti',
        cell: info => {
          const val = info.getValue() as number;
          return <span className="font-tabular">{val != null ? Number(val).toFixed(2) : '—'}</span>;
        },
      },
      {
        accessorKey: 'status_mahasiswa',
        header: 'Status',
        cell: info => {
          const isDropout = info.getValue() === 'Dropout';
          return (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-700 ${
                isDropout
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${isDropout ? 'bg-rose-500' : 'bg-emerald-500'}`}
              />
              {info.getValue() as string}
            </span>
          );
        },
      },
      {
        id: 'aksi',
        header: 'Aksi',
        cell: info => {
          const rowId = info.row.original.id;
          return (
            <div className="flex items-center gap-1.5">
              <a
                href={`/student-detail?id=${rowId}`}
                title="Lihat Detail Profil Mahasiswa"
                className="p-1.5 rounded-lg border border-border bg-card hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-all text-muted-foreground"
              >
                <Icon name="EyeIcon" size={14} />
              </a>
              <a
                href="/student-prediction-form"
                title="Prediksi Ulang"
                className="p-1.5 rounded-lg border border-border bg-card hover:bg-primary/10 hover:text-primary hover:border-primary/30 transition-all text-muted-foreground"
              >
                <Icon name="ChartBarIcon" size={14} />
              </a>
            </div>
          );
        },
        enableSorting: false,
      },
    ],
    [page, pageSize]
  );

  const dropoutPct = stats.total > 0 ? Math.round((stats.dropout / stats.total) * 100) : 0;
  const graduatePct = stats.total > 0 ? Math.round((stats.graduate / stats.total) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* KPI Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-card border border-border shadow-card">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <Icon name="CircleStackIcon" size={20} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-500">Total Dataset</p>
            <p className="text-lg font-700 text-foreground font-tabular">{totalCount.toLocaleString('id-ID')}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-card border border-border shadow-card">
          <div className="w-10 h-10 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-500">
            <Icon name="ExclamationTriangleIcon" size={20} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-500">Sampel Dropout</p>
            <p className="text-lg font-700 text-rose-600 dark:text-rose-400 font-tabular">
              {stats.dropout.toLocaleString('id-ID')} <span className="text-xs font-normal text-muted-foreground">({dropoutPct}%)</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-card border border-border shadow-card">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <Icon name="CheckCircleIcon" size={20} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-500">Sampel Graduate</p>
            <p className="text-lg font-700 text-emerald-600 dark:text-emerald-400 font-tabular">
              {stats.graduate.toLocaleString('id-ID')} <span className="text-xs font-normal text-muted-foreground">({graduatePct}%)</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 p-3.5 rounded-xl bg-card border border-border shadow-card">
          <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-500">
            <Icon name="CpuChipIcon" size={20} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-500">Halaman / Total</p>
            <p className="text-lg font-700 text-indigo-600 dark:text-indigo-400 font-tabular">
              {page} / {totalPages.toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* TanStack DataTable */}
      {loading ? (
        <div className="bg-card rounded-xl border border-border p-16 text-center shadow-card">
          <div className="w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-600 text-foreground">Memuat data dari database Supabase...</p>
          <p className="text-xs text-muted-foreground mt-1">Mengambil dataset mahasiswa untuk analisis AWEL-PSO</p>
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          searchPlaceholder="Cari berdasarkan nama prodi, status..."
          enableExport={true}
          exportFilename={`dataset-mahasiswa-${statusFilter}.csv`}
          filterComponent={
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={statusFilter}
                onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-xs font-500 focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">Semua Status Mahasiswa</option>
                <option value="Dropout">Hanya Dropout</option>
                <option value="Graduate">Hanya Graduate</option>
              </select>

              <select
                value={pageSize}
                onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-xs font-500 focus:outline-none focus:ring-2 focus:ring-ring"
                title="Jumlah baris per halaman dari Supabase"
              >
                <option value={25}>25 / halaman</option>
                <option value={50}>50 / halaman</option>
                <option value={100}>100 / halaman</option>
                <option value={200}>200 / halaman</option>
              </select>
            </div>
          }
        />
      )}

      {/* Server-side pagination — menelusuri seluruh dataset (3.630 data) */}
      {!loading && totalCount > 0 && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-card border border-border shadow-card flex-wrap gap-3">
          <span className="text-xs text-muted-foreground">
            Menampilkan {((page - 1) * pageSize + 1).toLocaleString('id-ID')}–
            {Math.min(page * pageSize, totalCount).toLocaleString('id-ID')} dari{' '}
            <strong className="text-foreground">{totalCount.toLocaleString('id-ID')}</strong> data
          </span>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(1)} disabled={page === 1} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed" title="Halaman pertama">
              <Icon name="ChevronDoubleLeftIcon" size={14} className="text-muted-foreground" />
            </button>
            <button onClick={() => setPage(p => Math.max(p - 1, 1))} disabled={page === 1} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed" title="Sebelumnya">
              <Icon name="ChevronLeftIcon" size={14} className="text-muted-foreground" />
            </button>
            <span className="px-3 text-xs font-600 text-foreground">
              {page} / {totalPages.toLocaleString('id-ID')}
            </span>
            <button onClick={() => setPage(p => Math.min(p + 1, totalPages))} disabled={page === totalPages} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed" title="Berikutnya">
              <Icon name="ChevronRightIcon" size={14} className="text-muted-foreground" />
            </button>
            <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed" title="Halaman terakhir">
              <Icon name="ChevronDoubleRightIcon" size={14} className="text-muted-foreground" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
