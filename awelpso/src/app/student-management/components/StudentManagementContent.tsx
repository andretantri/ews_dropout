'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import InterventionStatusBadge from '@/components/ui/InterventionStatusBadge';
import Modal from '@/components/ui/Modal';
import DatasetImport from './DatasetImport';
import DatasetTable from './DatasetTable';
import { studentService, type StudentRow, type RiskLevel } from '@/lib/studentService';
import { useAuth } from '@/contexts/AuthContext';
import { hasPermission } from '@/lib/rbac';

type SortField = keyof StudentRow;
type SortDir = 'asc' | 'desc';
type ActiveTab = 'students' | 'dataset' | 'import';

const ITEMS_PER_PAGE_OPTIONS = [10, 20, 50];

export default function StudentManagementContent() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('students');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRisk, setFilterRisk] = useState<string>('all');
  const [filterProdi, setFilterProdi] = useState<string>('all');
  const [filterAngkatan, setFilterAngkatan] = useState<string>('all');
  const [filterIntervensi, setFilterIntervensi] = useState<string>('all');
  const [filterDosen, setFilterDosen] = useState<string>('all');
  const [dosenList, setDosenList] = useState<{ id: string; full_name: string; email: string }[]>([]);
  const [bulkDosenId, setBulkDosenId] = useState<string>('');
  const [assigningDosen, setAssigningDosen] = useState(false);
  const [sortField, setSortField] = useState<SortField>('probability');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [deleteModal, setDeleteModal] = useState<string | null>(null);
  const [datasetCount, setDatasetCount] = useState(0);
  const [datasetRefreshKey, setDatasetRefreshKey] = useState(0);
  const [thresholds, setThresholds] = useState({ high: 70, medium: 40 });
  const { appUser } = useAuth();
  const canDeleteStudent = hasPermission(appUser?.role, 'students:delete');
  const canImportStudents = hasPermission(appUser?.role, 'students:import');
  const canAssignDosen = hasPermission(appUser?.role, 'students:assign_dosen');
  const canReadDataset = hasPermission(appUser?.role, 'dataset:read');
  const canWriteDataset = hasPermission(appUser?.role, 'dataset:write');
  const isAdmin = canDeleteStudent;

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importingStudents, setImportingStudents] = useState(false);
  const [passwordHint, setPasswordHint] = useState('<NIM>@awelpso!2026');
  const [importSummary, setImportSummary] = useState<any>(null);

  const fetchStudents = useCallback(() => {
    setLoading(true);
    studentService.getAllStudents()
      .then(setStudents)
      .catch(err => console.log('StudentManagement fetch error:', err?.message))
      .finally(() => setLoading(false));
  }, []);

  const fetchDatasetCount = useCallback(() => {
    studentService.getDatasetCount().then(setDatasetCount);
  }, []);

  useEffect(() => {
    fetchStudents();
    fetchDatasetCount();
    studentService.getRiskThresholds().then(setThresholds).catch(() => {});
  }, [fetchStudents, fetchDatasetCount]);

  useEffect(() => {
    if (!canAssignDosen) return;
    fetch('/api/db/users?role=Dosen+Wali')
      .then(r => r.json())
      .then(j => {
        if (Array.isArray(j)) setDosenList(j);
      })
      .catch(() => {});
  }, [canAssignDosen]);

  const dosenGroups = useMemo(() => {
    const counts = new Map<string, number>();
    let unassigned = 0;
    for (const s of students) {
      if (s.dosen_id) counts.set(s.dosen_id, (counts.get(s.dosen_id) || 0) + 1);
      else unassigned++;
    }
    return {
      groups: dosenList.map(d => ({
        id: d.id,
        name: d.full_name || d.email,
        count: counts.get(d.id) || 0,
      })),
      unassigned,
    };
  }, [students, dosenList]);

  const handleBulkAssignDosen = async () => {
    if (selectedIds.size === 0) return;
    setAssigningDosen(true);
    try {
      const res = await fetch('/api/db/students/assign-dosen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: Array.from(selectedIds),
          dosen_id: bulkDosenId || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.error) throw new Error(json.error || 'Gagal menugaskan dosen wali');
      toast.success(`${json.updated} mahasiswa berhasil ditugaskan`);
      setSelectedIds(new Set());
      fetchStudents();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menugaskan dosen wali');
    } finally {
      setAssigningDosen(false);
    }
  };

  const prodiList = Array.from(new Set(students.map(s => s.program_studi)));
  const angkatanList = Array.from(new Set(students.map(s => s.angkatan))).sort();

  const filtered = useMemo(() => {
    let result = [...students];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(s =>
        s.nama.toLowerCase().includes(q) ||
        s.nim.includes(q) ||
        s.program_studi.toLowerCase().includes(q)
      );
    }
    if (filterRisk !== 'all') result = result.filter(s => s.risk_level === filterRisk);
    if (filterProdi !== 'all') result = result.filter(s => s.program_studi === filterProdi);
    if (filterAngkatan !== 'all') result = result.filter(s => s.angkatan === filterAngkatan);
    if (filterIntervensi !== 'all') result = result.filter(s => s.intervention_status === filterIntervensi);
    if (filterDosen === 'unassigned') result = result.filter(s => !s.dosen_id);
    else if (filterDosen !== 'all') result = result.filter(s => s.dosen_id === filterDosen);
    result.sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return result;
  }, [students, search, filterRisk, filterProdi, filterAngkatan, filterIntervensi, filterDosen, sortField, sortDir]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === paginated.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(paginated.map(s => s.id)));
  };

  const openImportStudentsModal = async () => {
    setImportFile(null);
    setImportSummary(null);
    setImportModalOpen(true);
    try {
      const res = await fetch('/api/db/students/import');
      const j = await res.json();
      if (res.ok && j?.password_hint) setPasswordHint(j.password_hint);
    } catch { /* fallback */ }
  };

  const downloadStudentMasterTemplate = () => {
    const headers = ['NIM', 'Nama', 'Program_Studi', 'Angkatan', 'Gender', 'Email', 'Dosen_Wali_Email'];
    const sample = [
      ['2023310001', 'Ahmad Fauzi', 'Teknik Informatika', '2023', 'L', '', 'dosenwali@politeknik.ac.id'],
      ['2023310002', 'Siti Rahmawati', 'Akuntansi', '2023', 'P', 'siti.r@politeknik.ac.id', ''],
    ];
    const csv = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...sample.map(r => r.join(';'))].join('\n');
    const link = document.createElement('a');
    link.href = encodeURI(csv);
    link.download = 'template_master_mahasiswa.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Template master mahasiswa diunduh');
  };

  const handleImportStudents = async () => {
    if (!importFile) {
      toast.error('Pilih file CSV terlebih dahulu');
      return;
    }
    setImportingStudents(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      const res = await fetch('/api/db/students/import', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Import gagal');
      setImportSummary(json);
      toast.success(`Import selesai: ${json.studentsInserted} baru, ${json.accountsCreated} akun dibuat`);
      fetchStudents();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengimpor mahasiswa');
    } finally {
      setImportingStudents(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await studentService.deleteStudent(id);
    if (ok) {
      setStudents(prev => prev.filter(s => s.id !== id));
    } else {
      toast.error('Gagal menghapus: hak akses tidak cukup atau server menolak');
    }
    setDeleteModal(null);
  };

  const handleImportComplete = () => {
    fetchDatasetCount();
    setDatasetRefreshKey(k => k + 1);
    setActiveTab('dataset');
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <Icon name="ChevronUpDownIcon" size={14} className="text-muted-foreground opacity-40" />;
    return sortDir === 'asc'
      ? <Icon name="ChevronUpIcon" size={14} className="text-primary" />
      : <Icon name="ChevronDownIcon" size={14} className="text-primary" />;
  };

  const tabs: { id: ActiveTab; label: string; icon: string; badge?: string; show: boolean }[] = [
    { id: 'students', label: 'Data Mahasiswa', icon: 'UsersIcon', show: true },
    {
      id: 'dataset',
      label: 'Dataset PKL',
      icon: 'CircleStackIcon',
      badge: datasetCount > 0 ? datasetCount.toLocaleString('id-ID') : undefined,
      show: canReadDataset,
    },
    { id: 'import', label: 'Import Dataset', icon: 'ArrowUpTrayIcon', show: canWriteDataset },
  ];
  const visibleTabs = tabs.filter(t => t.show);

  const exportFullDataset = async () => {
    try {
      toast.info('Menyiapkan berkas export seluruh dataset...');

      let allRows: any[] = [];
      let page = 1;
      const pageSize = 500;
      while (true) {
        const res = await fetch(`/api/db/dataset?view=rows&page=${page}&pageSize=${pageSize}&status=all`);
        const json = await res.json();
        if (!res.ok || json.error || !json.rows || json.rows.length === 0) break;
        allRows.push(...json.rows);
        if (json.rows.length < pageSize) break;
        page++;
      }

      if (allRows.length === 0) {
        toast.error('Tidak ada data dataset untuk diekspor');
        return;
      }

      // Ambil keys dari row pertama
      const keys = Object.keys(allRows[0]);
      const csvContent =
        'data:text/csv;charset=utf-8,\uFEFF' +
        [
          keys.join(';'),
          ...allRows.map(row => keys.map(k => `"${String(row[k] ?? '').replace(/"/g, '""')}"`).join(';')),
        ].join('\n');

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `dataset_mahasiswa_awelpso_full_${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`${allRows.length.toLocaleString('id-ID')} data berhasil diekspor ke CSV!`);
    } catch (err: any) {
      toast.error('Gagal mengekspor data: ' + (err?.message || 'Error'));
    }
  };

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-700 text-foreground">Manajemen Data Mahasiswa</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {datasetCount > 0
              ? `${datasetCount.toLocaleString('id-ID')} records dataset PKL tersinkronisasi`
              : 'Kelola data mahasiswa dan dataset prediksi dropout'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {canImportStudents && (
            <button
              onClick={openImportStudentsModal}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-sm font-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 transition-all"
              title="Import daftar mahasiswa dan buat akun login Mahasiswa otomatis"
            >
              <Icon name="UserPlusIcon" size={16} />
              <span>Import Mahasiswa</span>
            </button>
          )}
          {canReadDataset && (
            <button
              onClick={exportFullDataset}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border bg-card text-sm font-600 text-foreground hover:bg-muted transition-all shadow-sm"
              title="Download seluruh data dataset ke file CSV"
            >
              <Icon name="ArrowDownTrayIcon" size={16} className="text-muted-foreground" />
              <span>Export Seluruh Dataset</span>
            </button>
          )}
          {canWriteDataset && (
            <button
              onClick={() => setActiveTab('import')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-primary/40 bg-primary/5 text-sm font-600 text-primary hover:bg-primary/10 transition-all"
            >
              <Icon name="ArrowUpTrayIcon" size={16} className="text-primary" />
              <span>Import CSV</span>
            </button>
          )}
          <Link
            href="/student-prediction-form"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 transition-all active:scale-95 shadow-sm"
          >
            <Icon name="PlusIcon" size={16} className="text-primary-foreground" />
            <span>Prediksi Baru</span>
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-muted/30 rounded-xl p-1 border border-border w-fit">
        {visibleTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-600 transition-all ${
              activeTab === tab.id
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon name={tab.icon as Parameters<typeof Icon>[0]['name']} size={15} />
            {tab.label}
            {tab.badge && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-700">
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab: Dataset PKL */}
      {activeTab === 'dataset' && (
        <DatasetTable refreshKey={datasetRefreshKey} />
      )}

      {/* Tab: Import */}
      {activeTab === 'import' && isAdmin && (
        <DatasetImport
          onImportComplete={handleImportComplete}
          currentCount={datasetCount}
        />
      )}

      {/* Tab: Students (existing table) */}
      {activeTab === 'students' && (
        <>
          {/* Pengelompokan Mahasiswa per Dosen Wali (Admin & Program Studi) */}
          {canAssignDosen && (dosenGroups.groups.length > 0 || dosenGroups.unassigned > 0) && (
            <div className="bg-card rounded-xl border border-border shadow-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-xs font-700 uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Icon name="UsersIcon" size={14} className="text-primary" />
                  Pengelompokan per Dosen Wali
                </p>
                <span className="text-[11px] text-muted-foreground">
                  Klik kelompok untuk memfilter mahasiswa, atau centang mahasiswa untuk menugaskan Dosen Wali
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { setFilterDosen('all'); setCurrentPage(1); }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-600 transition-all ${
                    filterDosen === 'all'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-muted/20 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Semua ({students.length})
                </button>
                {dosenGroups.groups.map(g => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => { setFilterDosen(g.id); setCurrentPage(1); }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-600 transition-all ${
                      filterDosen === g.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-muted/20 text-foreground hover:border-primary/40'
                    }`}
                  >
                    {g.name} <span className="ml-1 opacity-75">({g.count})</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => { setFilterDosen('unassigned'); setCurrentPage(1); }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-600 transition-all ${
                    filterDosen === 'unassigned'
                      ? 'border-amber-500 bg-amber-500/10 text-amber-600'
                      : 'border-border bg-muted/20 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Belum Ada Dosen Wali ({dosenGroups.unassigned})
                </button>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="bg-card rounded-xl border border-border shadow-card p-4">
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Icon name="MagnifyingGlassIcon" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Cari NIM, nama, atau program studi..."
                  value={search}
                  onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
                  className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
                />
              </div>
              <select
                value={filterRisk}
                onChange={e => { setFilterRisk(e.target.value); setCurrentPage(1); }}
                className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
              >
                <option value="all">Semua Risiko</option>
                <option value="High Risk">High Risk</option>
                <option value="Medium Risk">Medium Risk</option>
                <option value="Low Risk">Low Risk</option>
              </select>
              <select
                value={filterProdi}
                onChange={e => { setFilterProdi(e.target.value); setCurrentPage(1); }}
                className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
              >
                <option value="all">Semua Prodi</option>
                {prodiList.map(p => (
                  <option key={`filter-prodi-${p}`} value={p}>{p}</option>
                ))}
              </select>
              <select
                value={filterAngkatan}
                onChange={e => { setFilterAngkatan(e.target.value); setCurrentPage(1); }}
                className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
              >
                <option value="all">Semua Angkatan</option>
                {angkatanList.map(a => (
                  <option key={`filter-angkatan-${a}`} value={a}>{a}</option>
                ))}
              </select>
              <select
                value={filterIntervensi}
                onChange={e => { setFilterIntervensi(e.target.value); setCurrentPage(1); }}
                className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
              >
                <option value="all">Semua Status Intervensi</option>
                <option value="Belum Dilakukan">Belum Dilakukan</option>
                <option value="Proses">Proses</option>
                <option value="Selesai">Selesai</option>
              </select>
              {canAssignDosen && (
                <select
                  value={filterDosen}
                  onChange={e => { setFilterDosen(e.target.value); setCurrentPage(1); }}
                  className="px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
                >
                  <option value="all">Semua Dosen Wali</option>
                  <option value="unassigned">Belum Ada Dosen Wali</option>
                  {dosenList.map(d => (
                    <option key={`filter-dosen-${d.id}`} value={d.id}>{d.full_name || d.email}</option>
                  ))}
                </select>
              )}
              {(search || filterRisk !== 'all' || filterProdi !== 'all' || filterAngkatan !== 'all' || filterIntervensi !== 'all' || filterDosen !== 'all') && (
                <button
                  onClick={() => {
                    setSearch(''); setFilterRisk('all'); setFilterProdi('all');
                    setFilterAngkatan('all'); setFilterIntervensi('all'); setFilterDosen('all'); setCurrentPage(1);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm font-500 text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
                >
                  <Icon name="XMarkIcon" size={14} className="text-muted-foreground" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Bulk action bar */}
          {selectedIds.size > 0 && (
            <div className="flex items-center justify-between flex-wrap gap-3 bg-primary/10 border border-primary/30 rounded-xl px-4 py-3 animate-slide-up">
              <span className="text-sm font-600 text-primary">{selectedIds.size} mahasiswa dipilih</span>
              <div className="flex items-center gap-2 flex-wrap">
                {canAssignDosen && (
                  <>
                    <select
                      value={bulkDosenId}
                      onChange={e => setBulkDosenId(e.target.value)}
                      className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="">— Lepas / Tanpa Dosen Wali —</option>
                      {dosenList.map(d => (
                        <option key={`bulk-dosen-${d.id}`} value={d.id}>{d.full_name || d.email}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleBulkAssignDosen}
                      disabled={assigningDosen}
                      className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90 disabled:opacity-50 transition-all"
                    >
                      {assigningDosen ? 'Menyimpan...' : 'Tugaskan Dosen Wali'}
                    </button>
                  </>
                )}
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors"
                >
                  <Icon name="XMarkIcon" size={16} className="text-muted-foreground" />
                </button>
              </div>
            </div>
          )}

          {/* Table */}
          <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-sm min-w-[900px]">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === paginated.length && paginated.length > 0}
                        onChange={toggleSelectAll}
                        className="rounded border-border accent-primary"
                      />
                    </th>
                    {[
                      { field: 'nim' as SortField, label: 'NIM' },
                      { field: 'nama' as SortField, label: 'Nama' },
                      { field: 'program_studi' as SortField, label: 'Program Studi' },
                      { field: 'angkatan' as SortField, label: 'Angkatan' },
                      { field: 'semester' as SortField, label: 'Semester' },
                      { field: 'ipk' as SortField, label: 'IPK' },
                      { field: 'probability' as SortField, label: 'Probabilitas' },
                      { field: 'risk_level' as SortField, label: 'Risk Level' },
                      { field: 'intervention_status' as SortField, label: 'Intervensi' },
                      { field: 'last_prediction' as SortField, label: 'Prediksi Terakhir' },
                    ].map(col => (
                      <th
                        key={`col-${col.field}`}
                        className="py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground cursor-pointer hover:text-foreground transition-colors select-none"
                        onClick={() => handleSort(col.field)}
                      >
                        <div className="flex items-center gap-1">
                          {col.label}
                          <SortIcon field={col.field} />
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground">Dosen Wali</th>
                    <th className="py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={13} className="py-16 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                          <p className="text-sm text-muted-foreground">Memuat data mahasiswa...</p>
                        </div>
                      </td>
                    </tr>
                  ) : paginated.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="py-16 text-center">
                        <Icon name="UsersIcon" size={40} className="text-muted-foreground mx-auto mb-3" />
                        <p className="text-sm font-600 text-foreground">Tidak ada mahasiswa ditemukan</p>
                        <p className="text-xs text-muted-foreground mt-1">Coba ubah filter atau kata kunci pencarian</p>
                      </td>
                    </tr>
                  ) : (
                    paginated.map((student, rowIdx) => (
                      <tr
                        key={`student-row-${student.id}`}
                        className={`border-b border-border transition-colors group ${
                          rowIdx % 2 === 0 ? 'bg-card' : 'bg-muted/10'
                        } hover:bg-primary/5`}
                      >
                        <td className="py-3 px-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(student.id)}
                            onChange={() => toggleSelect(student.id)}
                            className="rounded border-border accent-primary"
                          />
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-600 text-foreground">{student.nim}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <span className="text-xs font-700 text-primary">{student.nama.charAt(0)}</span>
                            </div>
                            <span className="font-600 text-foreground truncate max-w-[140px]">{student.nama}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground max-w-[120px]">
                          <span className="truncate block">{student.program_studi}</span>
                        </td>
                        <td className="py-3 px-4 text-foreground font-500">{student.angkatan}</td>
                        <td className="py-3 px-4 text-foreground font-tabular">{student.semester}</td>
                        <td className="py-3 px-4">
                          <span className={`font-700 font-tabular ${
                            student.ipk < 2.0 ? 'text-risk-high' : student.ipk < 2.75 ? 'text-risk-medium' : 'text-risk-low'
                          }`}>
                            {Number(student.ipk).toFixed(2)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`font-700 font-tabular ${
                            student.probability >= thresholds.high ? 'text-risk-high' :
                            student.probability >= thresholds.medium ? 'text-risk-medium' : 'text-risk-low'
                          }`}>
                            {Number(student.probability).toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <RiskBadge level={student.risk_level as RiskLevel} size="sm" />
                        </td>
                        <td className="py-3 px-4">
                          <InterventionStatusBadge status={student.intervention_status} />
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground">{student.last_prediction || '—'}</td>
                        <td className="py-3 px-4 text-xs">
                          {student.dosen_nama ? (
                            <span className="font-600 text-foreground">{student.dosen_nama}</span>
                          ) : (
                            <span className="text-muted-foreground italic">Belum ditugaskan</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Link
                              href={`/student-detail?id=${student.id}`}
                              title="Lihat detail mahasiswa"
                              className="p-1.5 rounded-lg hover:bg-primary/10 transition-colors"
                            >
                              <Icon name="EyeIcon" size={15} className="text-primary" />
                            </Link>
                            <Link
                              href="/student-prediction-form"
                              title="Prediksi ulang mahasiswa ini"
                              className="p-1.5 rounded-lg hover:bg-primary/10 transition-colors"
                            >
                              <Icon name="ChartBarIcon" size={15} className="text-primary" />
                            </Link>
                            <button
                              title="Hapus data mahasiswa (Admin)"
                              onClick={() => setDeleteModal(student.id)}
                              className="p-1.5 rounded-lg hover:bg-accent/10 transition-colors"
                              style={{ display: isAdmin ? undefined : 'none' }}
                            >
                              <Icon name="TrashIcon" size={15} className="text-accent" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-border flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground">
                  Menampilkan {filtered.length === 0 ? 0 : Math.min((currentPage - 1) * itemsPerPage + 1, filtered.length)}–{Math.min(currentPage * itemsPerPage, filtered.length)} dari {filtered.length} mahasiswa
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">Per halaman:</span>
                  <select
                    value={itemsPerPage}
                    onChange={e => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                    className="text-xs px-2 py-1 rounded border border-border bg-input text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    {ITEMS_PER_PAGE_OPTIONS.map(n => (
                      <option key={`per-page-${n}`} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  <Icon name="ChevronDoubleLeftIcon" size={14} className="text-muted-foreground" />
                </button>
                <button onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  <Icon name="ChevronLeftIcon" size={14} className="text-muted-foreground" />
                </button>
                {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                  const pageNum = i + 1;
                  return (
                    <button
                      key={`page-btn-${pageNum}`}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-8 h-8 rounded-lg text-xs font-600 transition-colors ${
                        currentPage === pageNum
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border hover:bg-muted/60 text-foreground'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages || totalPages === 0} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  <Icon name="ChevronRightIcon" size={14} className="text-muted-foreground" />
                </button>
                <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages || totalPages === 0} className="p-1.5 rounded-lg border border-border hover:bg-muted/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                  <Icon name="ChevronDoubleRightIcon" size={14} className="text-muted-foreground" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Delete confirmation modal */}
      <Modal
        isOpen={!!deleteModal}
        onClose={() => setDeleteModal(null)}
        title="Hapus Data Mahasiswa"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-risk-high border border-risk-high">
            <Icon name="ExclamationTriangleIcon" size={18} className="text-risk-high flex-shrink-0 mt-0.5" />
            <p className="text-sm text-foreground">
              Data mahasiswa dan seluruh riwayat prediksi akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setDeleteModal(null)}
              className="px-4 py-2 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
            >
              Batal
            </button>
            <button
              onClick={() => deleteModal && handleDelete(deleteModal)}
              className="px-4 py-2 rounded-lg bg-accent text-accent-foreground text-sm font-600 hover:bg-accent/90 transition-all active:scale-95"
            >
              Ya, Hapus Data
            </button>
          </div>
        </div>
      </Modal>

      {/* Import Master Mahasiswa Modal */}
      <Modal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Master Mahasiswa & Akun Login"
        size="md"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs space-y-1">
            <p className="font-600 text-foreground">Otomatisasi Akun Login Mahasiswa:</p>
            <p className="text-muted-foreground">
              Mahasiswa yang belum memiliki akun akan dibuatkan akun otomatis dengan username <strong>NIM</strong> dan password default <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-foreground">{passwordHint}</code>.
            </p>
            {isAdmin && (
              <p className="text-muted-foreground">
                Format password default dapat diubah di <Link href="/reference-data" className="text-primary underline">Referensi Data → Pengaturan</Link> (<code className="font-mono">student_account_config</code>).
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Format kolom: NIM, Nama, Program_Studi, Angkatan, Gender, Email, Dosen_Wali_Email</span>
            <button
              type="button"
              onClick={downloadStudentMasterTemplate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-600 hover:bg-muted/60 flex-shrink-0"
            >
              <Icon name="ArrowDownTrayIcon" size={14} />
              Unduh Template
            </button>
          </div>

          <div>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={e => setImportFile(e.target.files?.[0] || null)}
              className="w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-600 file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
            />
          </div>

          {importSummary && (
            <div className="p-3 rounded-lg border border-border bg-muted/30 text-xs space-y-1">
              <p className="font-600 text-foreground">
                Hasil: {importSummary.studentsInserted} mahasiswa baru · {importSummary.studentsUpdated} diperbarui · {importSummary.accountsCreated} akun login dibuat · {importSummary.skipped} dilewati
              </p>
              {Array.isArray(importSummary.errors) && importSummary.errors.length > 0 && (
                <ul className="list-disc pl-4 text-rose-600 space-y-0.5 max-h-28 overflow-y-auto">
                  {importSummary.errors.map((err: string, idx: number) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setImportModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-border text-sm font-600 hover:bg-muted/60"
            >
              Tutup
            </button>
            <button
              onClick={handleImportStudents}
              disabled={importingStudents || !importFile}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 disabled:opacity-50"
            >
              {importingStudents ? 'Mengimpor...' : 'Import Sekarang'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}