'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import InterventionStatusBadge from '@/components/ui/InterventionStatusBadge';
import ProbabilityGauge from '@/app/prediction-result/components/ProbabilityGauge';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { studentService, type StudentRow, type PredictionRow, type InterventionRow, type RiskLevel } from '@/lib/studentService';
import { predictStudent } from '@/lib/apiService';
import { useAuth } from '@/contexts/AuthContext';
import { hasPermission } from '@/lib/rbac';

type TabId = 'ringkasan' | 'riwayat' | 'intervensi';

/** Baris dataset (snake_case) → nilai form (camelCase) sebagai basis prediksi ulang. */
function datasetRowToForm(ds: any): Record<string, string> {
  const s = (v: any) => (v === null || v === undefined ? '' : String(v));
  return {
    statusPerkawinan: s(ds.status_perkawinan),
    jalurMasuk: s(ds.jalur_masuk_perguruan_tinggi),
    kehadiranSiangMalam: s(ds.waktu_perkuliahan),
    kewarganegaraan: s(ds.kewarganegaraan),
    gender: s(ds.jenis_kelamin),
    usia: s(ds.usia_saat_masuk_kuliah),
    internasional: s(ds.mahasiswa_internasional),
    kebutuhanKhusus: s(ds.kebutuhan_dukungan_akademik_khusus),
    pendidikanIbu: s(ds.pendidikan_ibu),
    pendidikanAyah: s(ds.pendidikan_ayah),
    pekerjaanIbu: s(ds.pekerjaan_ibu),
    pekerjaanAyah: s(ds.pekerjaan_ayah),
    debitur: s(ds.riwayat_tunggakan_ukt),
    stabilitas: s(ds.stabilitas_tempat_tinggal),
    beasiswa: s(ds.status_beasiswa),
    biayaKuliahTerkini: s(ds.kelancaran_pembayaran_ukt),
    ipSem1: s(ds.nilai_akademik_semester_1),
    ipSem2: s(ds.nilai_akademik_semester_2),
    mkLulusSem1: s(ds.mata_kuliah_lulus_semester_1),
    mkLulusSem2: s(ds.mata_kuliah_lulus_semester_2),
    evaluasiSem1: s(ds.aktivitas_evaluasi_semester_1),
    evaluasiSem2: s(ds.aktivitas_evaluasi_semester_2),
    tanpaEvaluasiSem1: s(ds.mata_kuliah_tanpa_evaluasi_semester_1),
    tanpaEvaluasiSem2: s(ds.mata_kuliah_tanpa_evaluasi_semester_2),
    motivasiBelajar: s(ds.motivasi_belajar),
    stresAkademik: s(ds.stres_akademik),
    niatBerhenti: s(ds.niat_berhenti_kuliah),
  };
}

export default function StudentDetailContent() {
  const searchParams = useSearchParams();
  const studentId = searchParams.get('id');

  const [activeTab, setActiveTab] = useState<TabId>('ringkasan');
  const [student, setStudent] = useState<StudentRow | null>(null);
  const [predictions, setPredictions] = useState<PredictionRow[]>([]);
  const [interventions, setInterventions] = useState<InterventionRow[]>([]);
  const [datasetRow, setDatasetRow] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Prediksi ulang cepat — hanya field kunci, basis dari baris dataset bila ada
  const [quickOpen, setQuickOpen] = useState(false);
  const [quick, setQuick] = useState({ ipSem1: '', ipSem2: '', mk1: '', mk2: '', mot: '3', str: '2', niat: '1' });
  const [quickResult, setQuickResult] = useState<any>(null);
  const [quickLoading, setQuickLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  const { appUser } = useAuth();

  // Penugasan dosen wali (Admin & Program Studi)
  const canAssignDosen = hasPermission(appUser?.role, 'students:assign_dosen');
  const canManageInterventions = hasPermission(appUser?.role, 'interventions:write');
  const canCreatePrediction = hasPermission(appUser?.role, 'predictions:create');
  const [dosenList, setDosenList] = useState<any[]>([]);
  const [dosenId, setDosenId] = useState<string>('');
  const [dosenSaving, setDosenSaving] = useState(false);
  const [recActions, setRecActions] = useState<Record<RiskLevel, { title: string; actions: string[] }> | null>(null);

  useEffect(() => {
    setMounted(true);
    studentService.getRecommendedActions().then(setRecActions).catch(() => {});
  }, []);

  // Tambah intervensi — modal dengan penginputan sungguhan
  const [intvOpen, setIntvOpen] = useState(false);
  const [intvTypes, setIntvTypes] = useState<string[]>([]);
  const [intvSaving, setIntvSaving] = useState(false);
  const [intvForm, setIntvForm] = useState({
    jenis: '',
    tanggal: new Date().toISOString().slice(0, 10),
    status: 'Belum Dilakukan' as InterventionRow['status'],
    dosen: '',
    catatan: '',
  });

  const openIntvModal = async () => {
    setIntvForm({
      jenis: '',
      tanggal: new Date().toISOString().slice(0, 10),
      status: 'Belum Dilakukan',
      dosen: appUser?.name || '',
      catatan: '',
    });
    setIntvOpen(true);
    try {
      const types = await studentService.getInterventionTypes();
      setIntvTypes(types);
      if (types.length > 0) setIntvForm(f => ({ ...f, jenis: f.jenis || types[0] }));
    } catch {
      // fallback sudah ditangani service
    }
  };

  const handleSaveIntv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    if (!intvForm.jenis) {
      toast.error('Jenis intervensi wajib dipilih');
      return;
    }
    setIntvSaving(true);
    try {
      // Pastikan baris students nyata (profil dataset saja belum punya id students)
      let studentId: string = student.id;
      if ((await studentService.getStudentById(student.id).catch(() => null)) === null) {
        const ensured = await studentService.ensureStudentRow(student);
        if (!ensured) throw new Error('Gagal menyiapkan data mahasiswa');
        studentId = ensured;
      }
      const created = await studentService.createIntervention({
        student_id: studentId,
        jenis: intvForm.jenis,
        tanggal: intvForm.tanggal,
        status: intvForm.status,
        dosen: intvForm.dosen,
        catatan: intvForm.catatan,
      });
      if (created) setInterventions(list => [created, ...list]);
      // Refresh status intervensi di header profil
      const profile = await studentService.getStudentProfile(studentId).catch(() => null);
      if (profile?.student) setStudent(profile.student);
      setIntvOpen(false);
      toast.success('Intervensi berhasil ditambahkan');
    } catch (err: any) {
      toast.error('Gagal menyimpan intervensi: ' + (err?.message || 'Terjadi kesalahan'));
    } finally {
      setIntvSaving(false);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const profile = await studentService.getStudentProfile(studentId);
        if (!profile) {
          setLoading(false);
          return;
        }
        setStudent(profile.student);
        setPredictions(profile.predictions);
        setInterventions(profile.interventions);
        setDosenId((profile.student as any)?.dosen_id || '');
        const ds = (profile as any).datasetRow || null;
        setDatasetRow(ds);
        // Prefill cepat: dataset bila ada, sonst IPK + default form
        const base = ds ? datasetRowToForm(ds) : {};
        setQuick({
          ipSem1: base.ipSem1 || (profile.student ? String(profile.student.ipk ?? '') : ''),
          ipSem2: base.ipSem2 || (profile.student ? String(profile.student.ipk ?? '') : ''),
          mk1: base.mkLulusSem1 || '',
          mk2: base.mkLulusSem2 || '',
          mot: base.motivasiBelajar || '3',
          str: base.stresAkademik || '2',
          niat: base.niatBerhenti || '1',
        });
        setQuickResult(null);
      } catch (err: any) {
        console.log('StudentDetail fetch error:', err.message);
        toast.error('Gagal memuat data mahasiswa');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [studentId]);

  const tabs: { id: TabId; label: string; icon: string; count?: number }[] = [
    { id: 'ringkasan', label: 'Ringkasan', icon: 'ChartBarIcon' },
    { id: 'riwayat', label: 'Riwayat Prediksi', icon: 'ClockIcon', count: predictions.length },
    { id: 'intervensi', label: 'Intervensi', icon: 'ClipboardDocumentCheckIcon', count: interventions.length },
  ];

  // Daftar dosen untuk penugasan (Admin & Program Studi)
  useEffect(() => {
    if (!canAssignDosen) return;
    fetch('/api/db/users?role=Dosen+Wali')
      .then(r => r.json())
      .then(j => {
        if (Array.isArray(j)) setDosenList(j);
      })
      .catch(() => {});
  }, [canAssignDosen]);

  const handleSaveDosen = async () => {
    if (!student) return;
    setDosenSaving(true);
    try {
      const res = await fetch(`/api/db/students/${student.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dosen_id: dosenId || null }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.error) throw new Error(json?.error || `HTTP ${res.status}`);
      setStudent(s => (s ? { ...s, dosen_id: dosenId || null } : s));
      toast.success('Dosen wali diperbarui');
    } catch (err: any) {
      toast.error('Gagal menugaskan dosen: ' + (err?.message || 'Terjadi kesalahan'));
    } finally {
      setDosenSaving(false);
    }
  };

  const handleStatusChange = async (interventionId: string, newStatus: string) => {    try {
      const ok = await studentService.updateInterventionStatus(
        interventionId,
        newStatus as InterventionRow['status'],
        student?.id
      );
      if (!ok) throw new Error('Gagal menyimpan');
      setInterventions(list => list.map(i => (i.id === interventionId ? { ...i, status: newStatus as InterventionRow['status'] } : i)));
      const profile = await studentService.getStudentProfile(studentId).catch(() => null);
      if (profile?.student) setStudent(profile.student);
      toast.success(`Status intervensi diperbarui: ${newStatus}`);
    } catch (err: any) {
      toast.error('Gagal memperbarui status: ' + (err?.message || 'Terjadi kesalahan'));
    }
  };

  const setQ = (k: keyof typeof quick) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setQuick(q => ({ ...q, [k]: e.target.value }));

  const handleQuickPredict = async () => {
    if (!student) return;
    const ip1 = Number(quick.ipSem1);
    const ip2 = Number(quick.ipSem2);
    if (!Number.isFinite(ip1) || ip1 < 0 || ip1 > 4 || !Number.isFinite(ip2) || ip2 < 0 || ip2 > 4) {
      toast.error('IP Semester 1 & 2 wajib diisi dengan skala 0–4');
      return;
    }
    setQuickLoading(true);
    try {
      const base = datasetRow ? datasetRowToForm(datasetRow) : {};
      const payload = {
        nim: student.nim,
        nama: student.nama,
        programStudi: student.program_studi,
        angkatan: student.angkatan,
        gender: student.gender,
        ...base,
        ipSem1: quick.ipSem1,
        ipSem2: quick.ipSem2,
        mkLulusSem1: quick.mk1,
        mkLulusSem2: quick.mk2,
        motivasiBelajar: quick.mot,
        stresAkademik: quick.str,
        niatBerhenti: quick.niat,
      };
      const result = await predictStudent(payload);
      setQuickResult(result);
      const prob = Number(result.probability_dropout) || 0;
      const risk = (result.risk_level as StudentRow['risk_level']) || 'Low Risk';
      const ipk = (ip1 + ip2) / 2;
      await studentService.savePredictionResult({
        nim: student.nim,
        nama: student.nama,
        programStudi: student.program_studi,
        angkatan: student.angkatan,
        gender: student.gender,
        ipk,
        probability: prob,
        riskLevel: risk,
        prediction: result.prediction,
        modelVersion: result.model_version,
      });
      const profile = await studentService.getStudentProfile(studentId);
      if (profile?.student) {
        setStudent(profile.student);
        setPredictions(profile.predictions);
      }
      toast.success('Prediksi ulang berhasil & tersimpan');
    } catch (err: any) {
      toast.error('Gagal prediksi ulang: ' + (err?.message || 'Backend tidak terjangkau'));
    } finally {
      setQuickLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Memuat data mahasiswa...</p>
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <Icon name="UserIcon" size={40} className="text-muted-foreground mx-auto mb-3" />
          <p className="text-sm font-600 text-foreground">Data mahasiswa tidak ditemukan</p>
          <Link href="/student-management" className="text-xs text-primary hover:underline mt-2 inline-block">
            Kembali ke daftar mahasiswa
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm">
        <Link href="/student-management" className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
          <Icon name="UsersIcon" size={14} className="text-muted-foreground" />
          Data Mahasiswa
        </Link>
        <Icon name="ChevronRightIcon" size={14} className="text-muted-foreground" />
        <span className="text-foreground font-500">{student.nama}</span>
      </div>

      {/* Profile header */}
      <div className="bg-card rounded-xl border border-border shadow-card p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
              <span className="text-2xl font-700 text-primary-foreground">
                {student.nama.charAt(0)}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl font-700 text-foreground">{student.nama}</h1>
                <RiskBadge level={student.risk_level} size="md" />
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                <span className="font-mono font-600 text-foreground">{student.nim}</span>
                {' · '}{student.program_studi}{' · '}Angkatan {student.angkatan}
              </p>
              <div className="flex items-center gap-4 mt-2 flex-wrap">
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Icon name="AcademicCapIcon" size={12} className="text-muted-foreground" />
                  IPK: <span className="font-600 text-foreground">{Number(student.ipk).toFixed(2)}</span>
                </span>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Icon name="BookOpenIcon" size={12} className="text-muted-foreground" />
                  Semester: <span className="font-600 text-foreground">{student.semester}</span>
                </span>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Icon name="UserIcon" size={12} className="text-muted-foreground" />
                  {student.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canCreatePrediction && (
              <Link
                href="/student-prediction-form"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
              >
                <Icon name="ChartBarIcon" size={16} className="text-muted-foreground" />
                Prediksi Ulang
              </Link>
            )}
            {canAssignDosen && (
              <div className="flex items-center gap-2">
                <select
                  value={dosenId}
                  onChange={e => setDosenId(e.target.value)}
                  title="Dosen wali penanggung jawab"
                  className="text-xs px-2.5 py-2 rounded-lg border border-border bg-input text-foreground focus:outline-none focus:ring-2 focus:ring-ring max-w-[180px]"
                >
                  <option value="">— Tanpa dosen wali —</option>
                  {dosenList.map(d => (
                    <option key={`dosen-${d.id}`} value={d.id}>{d.full_name || d.email}</option>
                  ))}
                </select>
                <button
                  onClick={handleSaveDosen}
                  disabled={dosenSaving}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-600 text-foreground hover:bg-muted/60 transition-all disabled:opacity-60"
                >
                  {dosenSaving ? 'Menyimpan…' : 'Tugaskan'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Risk summary strip */}
        <div className={`mt-4 p-3 rounded-lg border ${
          student.risk_level === 'High Risk' ? 'bg-risk-high border-risk-high' :
          student.risk_level === 'Medium Risk'? 'bg-risk-medium border-risk-medium' : 'bg-risk-low border-risk-low'
        }`}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Icon
                name={student.risk_level === 'High Risk' ? 'ExclamationTriangleIcon' : student.risk_level === 'Medium Risk' ? 'ExclamationCircleIcon' : 'CheckCircleIcon'}
                size={16}
                className={student.risk_level === 'High Risk' ? 'text-risk-high' : student.risk_level === 'Medium Risk' ? 'text-risk-medium' : 'text-risk-low'}
              />
              <span className={`text-sm font-600 ${
                student.risk_level === 'High Risk' ? 'text-risk-high' :
                student.risk_level === 'Medium Risk'? 'text-risk-medium' : 'text-risk-low'
              }`}>
                Probabilitas Dropout: <span className="font-700 font-tabular">{Number(student.probability).toFixed(2)}%</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                Prediksi terakhir: {student.last_prediction || '—'}
              </span>
              <InterventionStatusBadge status={student.intervention_status} />
            </div>
          </div>
        </div>
      </div>

      {/* Prediksi Ulang Cepat — tanpa isi ulang seluruh form */}
      <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
        <button
          onClick={() => setQuickOpen(o => !o)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/40 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Icon name="BoltIcon" size={18} className="text-[#1e40af]" />
            <div className="text-left">
              <p className="text-sm font-700 text-foreground">Prediksi Ulang Cepat</p>
              <p className="text-xs text-muted-foreground">Ubah hanya IP & faktor psikologis — data lain diambil dari profil</p>
            </div>
          </div>
          <Icon name={quickOpen ? 'ChevronUpIcon' : 'ChevronDownIcon'} size={16} className="text-muted-foreground" />
        </button>

        {quickOpen && (
          <div className="px-6 pb-6 pt-1 border-t border-border space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">IP Sem 1 (0–4) *</label>
                <input type="number" step="0.01" min="0" max="4" value={quick.ipSem1} onChange={setQ('ipSem1')}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm font-tabular focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">IP Sem 2 (0–4) *</label>
                <input type="number" step="0.01" min="0" max="4" value={quick.ipSem2} onChange={setQ('ipSem2')}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm font-tabular focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">MK Lulus S1</label>
                <input type="number" min="0" max="20" value={quick.mk1} onChange={setQ('mk1')} placeholder="—"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm font-tabular focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">MK Lulus S2</label>
                <input type="number" min="0" max="20" value={quick.mk2} onChange={setQ('mk2')} placeholder="—"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm font-tabular focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">Motivasi (1–5)</label>
                <select value={quick.mot} onChange={setQ('mot')}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                  {['1', '2', '3', '4', '5'].map(v => <option key={`qm-${v}`} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">Stres (1–5)</label>
                <select value={quick.str} onChange={setQ('str')}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                  {['1', '2', '3', '4', '5'].map(v => <option key={`qs-${v}`} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">Niat Berhenti (1–3)</label>
                <select value={quick.niat} onChange={setQ('niat')}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring">
                  <option value="1">1 — Tidak pernah</option>
                  <option value="2">2 — Sesekali</option>
                  <option value="3">3 — Sering</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleQuickPredict}
                  disabled={quickLoading}
                  className="w-full flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e40af] text-white text-sm font-600 hover:bg-[#173a8f] transition-all active:scale-95 disabled:opacity-60"
                >
                  <Icon name={quickLoading ? 'ArrowPathIcon' : 'CpuChipIcon'} size={16} className={quickLoading ? 'animate-spin' : ''} />
                  {quickLoading ? 'Memproses…' : 'Hitung Ulang'}
                </button>
              </div>
            </div>

            {quickResult && (
              <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <RiskBadge level={quickResult.risk_level} size="md" />
                  <span className="text-sm font-700 text-foreground font-tabular">
                    {(Number(quickResult.probability_dropout) * 100).toFixed(2)}%
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {quickResult.prediction} · {quickResult.model_version} · tersimpan ke riwayat
                  </span>
                </div>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc pl-4">
                  {(quickResult.recommendation || []).map((r: string, i: number) => (
                    <li key={`qr-${i}`}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
        <div className="flex border-b border-border">
          {tabs.map(tab => (
            <button
              key={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-600 transition-all border-b-2 -mb-px ${
                activeTab === tab.id
                  ? 'border-primary text-primary bg-primary/5' :'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40'
              }`}
            >
              <Icon name={tab.icon as Parameters<typeof Icon>[0]['name']} size={16} />
              {tab.label}
              {tab.count !== undefined && (
                <span className={`text-xs rounded-full px-1.5 py-0.5 ${
                  activeTab === tab.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* Tab: Ringkasan */}
          {activeTab === 'ringkasan' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Prediksi', value: String(predictions.length), icon: 'ChartBarIcon' },
                  { label: 'Probabilitas Terkini', value: `${Number(student.probability).toFixed(1)}%`, icon: 'ExclamationTriangleIcon' },
                  { label: 'Intervensi Aktif', value: String(interventions.filter(i => i.status === 'Proses').length), icon: 'ClipboardDocumentCheckIcon' },
                  { label: 'IPK Saat Ini', value: Number(student.ipk).toFixed(2), icon: 'AcademicCapIcon' },
                ].map((stat) => (
                  <div key={`sum-${stat.label}`} className="p-4 rounded-xl border border-border bg-muted/20 text-center">
                    <Icon name={stat.icon as Parameters<typeof Icon>[0]['name']} size={20} className="text-primary mx-auto mb-2" />
                    <p className="text-xl font-700 text-foreground font-tabular">{stat.value}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Visualisasi: gauge + tren probabilitas + progress intervensi */}
              {(() => {
                const sorted = [...predictions].reverse();
                const trendData = sorted.map((p, i) => ({
                  name: p.tanggal ? p.tanggal.slice(5) : `#${i + 1}`,
                  full: p.tanggal || `#${i + 1}`,
                  probabilitas: Number(Number(p.probability).toFixed(2)),
                }));
                const first = sorted.length ? Number(sorted[0].probability) : 0;
                const last = sorted.length ? Number(sorted[sorted.length - 1].probability) : 0;
                const delta = last - first;
                const done = interventions.filter(i => i.status === 'Selesai').length;
                const active = interventions.filter(i => i.status === 'Proses').length;
                const todo = interventions.filter(i => i.status === 'Belum Dilakukan').length;
                const progressPct = interventions.length ? Math.round((done / interventions.length) * 100) : 0;
                const prob01 = Math.min(1, Math.max(0, Number(student.probability) / 100));
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                    <div className="lg:col-span-2 p-5 rounded-xl border border-border bg-muted/20 flex flex-col items-center">
                      <p className="text-xs font-600 uppercase tracking-wider text-muted-foreground self-start mb-2">
                        Probabilitas Dropout
                      </p>
                      <ProbabilityGauge probability={prob01} riskLevel={student.risk_level} />
                      <div className="mt-2">
                        <RiskBadge level={student.risk_level} size="md" />
                      </div>
                    </div>
                    <div className="lg:col-span-3 p-5 rounded-xl border border-border bg-muted/20">
                      <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                        <p className="text-xs font-600 uppercase tracking-wider text-muted-foreground">
                          Tren Probabilitas ({predictions.length}x prediksi)
                        </p>
                        {sorted.length >= 2 && (
                          <span className={`text-xs font-700 font-tabular ${delta >= 0 ? 'text-risk-high' : 'text-risk-low'}`}>
                            {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(2)}% ({first.toFixed(1)}% → {last.toFixed(1)}%)
                          </span>
                        )}
                      </div>
                      {trendData.length >= 2 ? (
                        <ResponsiveContainer width="100%" height={180}>
                          <LineChart data={trendData} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                            <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={40} />
                            <Tooltip
                              contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
                              labelFormatter={(_, payload) => (payload?.[0]?.payload as { full?: string })?.full || ''}
                              formatter={(v) => [`${Number(v).toFixed(2)}%`, 'Probabilitas']}
                            />
                            <Line type="monotone" dataKey="probabilitas" stroke="var(--risk-high)" strokeWidth={2} dot={{ r: 3, fill: 'var(--risk-high)' }} activeDot={{ r: 5 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-[180px] flex flex-col items-center justify-center gap-2 text-center">
                          <Icon name="ChartBarIcon" size={28} className="text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">
                            {trendData.length === 1 ? 'Baru 1 prediksi — grafik tren muncul setelah 2x prediksi' : 'Belum ada data tren'}
                          </p>
                        </div>
                      )}
                      <div className="mt-3 pt-3 border-t border-border">
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="text-xs font-600 text-foreground">Progress Intervensi</p>
                          <p className="text-xs font-700 font-tabular text-foreground">{progressPct}% selesai</p>
                        </div>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-risk-low transition-all"
                            style={{ width: `${progressPct}%`, background: 'var(--risk-low)' }}
                          />
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1.5">
                          {done} selesai · {active} proses · {todo} belum dilakukan (total {interventions.length})
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="rounded-xl border border-border overflow-hidden">
                <div className="px-4 py-3 bg-muted/30 border-b border-border">
                  <h3 className="text-sm font-600 text-foreground">Data Akademik Terkini</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3">
                  {[
                    { label: 'Program Studi', value: student.program_studi },
                    { label: 'Angkatan', value: student.angkatan },
                    { label: 'Semester Aktif', value: `Semester ${student.semester}` },
                    { label: 'IPK Kumulatif', value: Number(student.ipk).toFixed(2) },
                    { label: 'Gender', value: student.gender === 'L' ? 'Laki-laki' : 'Perempuan' },
                    { label: 'Status Intervensi', value: student.intervention_status },
                  ].map((field, idx) => (
                    <div key={`detail-field-${idx}`} className="px-4 py-3 border-b border-r border-border">
                      <p className="text-xs text-muted-foreground mb-0.5">{field.label}</p>
                      <p className="text-sm font-600 text-foreground">{field.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rekomendasi Intervensi & Keputusan Sistem Berdasarkan Hasil Prediksi AWEL-PSO */}
              {(() => {
                const currentRisk = student.risk_level as RiskLevel;
                const recData = recActions ? recActions[currentRisk] : null;
                const actions = recData?.actions || [];
                const title = recData?.title || (
                  currentRisk === 'High Risk' ? 'Prioritas Tinggi — Intervensi Segera (≤ 7 hari)' :
                  currentRisk === 'Medium Risk' ? 'Prioritas Sedang — Monitoring Berkala (≤ 30 hari)' :
                  'Kondisi Aman — Monitoring Rutin Tiap Semester'
                );

                const riskTheme =
                  currentRisk === 'High Risk' ? 'border-rose-500/30 bg-rose-500/5' :
                  currentRisk === 'Medium Risk' ? 'border-amber-500/30 bg-amber-500/5' :
                  'border-emerald-500/30 bg-emerald-500/5';

                const badgeTheme =
                  currentRisk === 'High Risk' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' :
                  currentRisk === 'Medium Risk' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' :
                  'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';

                return (
                  <div className={`rounded-xl border p-5 space-y-4 ${riskTheme}`}>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <Icon
                          name={currentRisk === 'High Risk' ? 'ExclamationTriangleIcon' : 'ClipboardDocumentListIcon'}
                          size={20}
                          className={currentRisk === 'High Risk' ? 'text-rose-500' : currentRisk === 'Medium Risk' ? 'text-amber-500' : 'text-emerald-500'}
                        />
                        <div>
                          <h3 className="text-sm font-700 text-foreground">Rekomendasi Intervensi & Keputusan</h3>
                          <p className="text-xs text-muted-foreground">{title}</p>
                        </div>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-700 border ${badgeTheme}`}>
                        {currentRisk} ({Number(student.probability).toFixed(1)}%)
                      </span>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-600 text-foreground">
                        Tindakan dan Keputusan yang Disarankan oleh Model AWEL-PSO:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {actions.map((act, i) => (
                          <div key={`rec-act-${i}`} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-card/80 border border-border/80">
                            <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 text-xs font-700 mt-0.5">
                              {i + 1}
                            </span>
                            <span className="text-xs text-foreground leading-relaxed">{act}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {appUser?.role !== 'Mahasiswa' && (
                      <div className="flex items-center justify-between pt-2 border-t border-border/60 flex-wrap gap-2">
                        <p className="text-[11px] text-muted-foreground">
                          Status Intervensi saat ini: <strong className="text-foreground">{student.intervention_status}</strong>
                        </p>
                        <button
                          onClick={openIntvModal}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90 transition-all shadow-sm"
                        >
                          <Icon name="PlusIcon" size={13} className="text-primary-foreground" />
                          <span>Tindak Lanjuti (Tambah Intervensi)</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* Tab: Riwayat Prediksi */}
          {activeTab === 'riwayat' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Riwayat prediksi model AWEL-PSO untuk mahasiswa ini
              </p>
              {predictions.length === 0 ? (
                <div className="text-center py-12">
                  <Icon name="ClockIcon" size={40} className="text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm font-600 text-foreground">Belum ada riwayat prediksi</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-3 px-4 text-xs font-600 uppercase tracking-wider text-muted-foreground">Tanggal</th>
                          <th className="text-left py-3 px-4 text-xs font-600 uppercase tracking-wider text-muted-foreground">Probabilitas</th>
                          <th className="text-left py-3 px-4 text-xs font-600 uppercase tracking-wider text-muted-foreground">Risk Level</th>
                          <th className="text-left py-3 px-4 text-xs font-600 uppercase tracking-wider text-muted-foreground">Prediksi</th>
                          <th className="text-left py-3 px-4 text-xs font-600 uppercase tracking-wider text-muted-foreground">Model</th>
                        </tr>
                      </thead>
                      <tbody>
                        {predictions.map((pred) => (
                          <tr key={`pred-row-${pred.id}`} className="border-b border-border hover:bg-muted/30 transition-colors">
                            <td className="py-3 px-4 font-500 text-foreground">{pred.tanggal}</td>
                            <td className="py-3 px-4 min-w-[150px]">
                              <span className="font-700 font-tabular text-foreground">{Number(pred.probability).toFixed(2)}%</span>
                              <span className="block h-1.5 rounded-full bg-muted mt-1.5 overflow-hidden">
                                <span
                                  className="block h-full rounded-full"
                                  style={{
                                    width: `${Math.min(100, Math.max(0, Number(pred.probability)))}%`,
                                    background:
                                      pred.risk_level === 'High Risk' ? 'var(--risk-high)'
                                      : pred.risk_level === 'Medium Risk' ? 'var(--risk-medium)'
                                      : 'var(--risk-low)',
                                  }}
                                />
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <RiskBadge level={pred.risk_level} size="sm" />
                            </td>
                            <td className="py-3 px-4">
                              <span className={`text-sm font-600 ${pred.prediction === 'Dropout' ? 'text-risk-high' : 'text-risk-low'}`}>
                                {pred.prediction}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-muted-foreground">{pred.model_version}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {predictions.length >= 2 && (
                    <div className="p-3 rounded-lg bg-risk-high border border-risk-high">
                      <p className="text-xs text-risk-high font-600 flex items-center gap-2">
                        <Icon name="ArrowTrendingUpIcon" size={14} className="text-risk-high" />
                        Tren probabilitas dropout: {Number(predictions[predictions.length - 1]?.probability).toFixed(2)}% → {Number(predictions[0]?.probability).toFixed(2)}% dalam {predictions.length} prediksi terakhir
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Tab: Intervensi */}
          {activeTab === 'intervensi' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Riwayat dan status intervensi yang telah dilakukan</p>
                {appUser?.role !== 'Mahasiswa' && (
                  <button
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90 transition-all active:scale-95"
                    onClick={openIntvModal}
                  >
                    <Icon name="PlusIcon" size={14} className="text-primary-foreground" />
                    Tambah Intervensi
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {interventions.map((intv) => (
                  <div key={`intv-${intv.id}`} className="p-4 rounded-xl border border-border hover:shadow-card transition-all">
                    <div className="flex items-start justify-between flex-wrap gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h4 className="text-sm font-700 text-foreground">{intv.jenis}</h4>
                          <InterventionStatusBadge status={intv.status} />
                        </div>
                        <p className="text-xs text-muted-foreground mb-2">
                          {intv.tanggal} · {intv.dosen}
                        </p>
                        <p className="text-sm text-muted-foreground">{intv.catatan}</p>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        {canManageInterventions && intv.status !== 'Selesai' && (
                          <select
                            defaultValue={intv.status}
                            onChange={(e) => handleStatusChange(intv.id, e.target.value)}
                            className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-input text-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
                          >
                            <option value="Belum Dilakukan">Belum Dilakukan</option>
                            <option value="Proses">Proses</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {interventions.length === 0 && (
                <div className="text-center py-12">
                  <Icon name="ClipboardDocumentListIcon" size={40} className="text-muted-foreground mx-auto mb-3" />
                  <p className="text-sm font-600 text-foreground">Belum ada intervensi</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Buat intervensi pertama untuk mahasiswa ini berdasarkan hasil prediksi AWEL-PSO
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Tambah Intervensi */}
      {mounted && intvOpen && createPortal(
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card w-full max-w-md rounded-2xl border border-border shadow-2xl p-6 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-700 text-foreground">Tambah Intervensi</h3>
                <p className="text-xs text-muted-foreground mt-0.5">{student.nama} · {student.nim}</p>
              </div>
              <button onClick={() => setIntvOpen(false)} className="p-1 rounded-lg text-muted-foreground hover:bg-muted">
                <Icon name="XMarkIcon" size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveIntv} className="space-y-4">
              <div>
                <label className="block text-xs font-600 text-foreground mb-1">Jenis Intervensi *</label>
                <select
                  value={intvForm.jenis}
                  onChange={e => setIntvForm(f => ({ ...f, jenis: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  required
                >
                  <option value="">— Pilih jenis —</option>
                  {intvTypes.map(t => <option key={`intv-type-${t}`} value={t}>{t}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-600 text-foreground mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={intvForm.tanggal}
                    onChange={e => setIntvForm(f => ({ ...f, tanggal: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-xs font-600 text-foreground mb-1">Status</label>
                  <select
                    value={intvForm.status}
                    onChange={e => setIntvForm(f => ({ ...f, status: e.target.value as InterventionRow['status'] }))}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="Belum Dilakukan">Belum Dilakukan</option>
                    <option value="Proses">Proses</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-600 text-foreground mb-1">Dosen / Petugas</label>
                <input
                  type="text"
                  value={intvForm.dosen}
                  onChange={e => setIntvForm(f => ({ ...f, dosen: e.target.value }))}
                  placeholder="Nama dosen wali / petugas"
                  className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="block text-xs font-600 text-foreground mb-1">Catatan</label>
                <textarea
                  rows={3}
                  value={intvForm.catatan}
                  onChange={e => setIntvForm(f => ({ ...f, catatan: e.target.value }))}
                  placeholder="Hasil observasi, rencana tindak lanjut..."
                  className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIntvOpen(false)}
                  className="px-4 py-2 rounded-lg border border-border text-xs font-600 hover:bg-muted text-foreground"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={intvSaving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1e40af] text-white text-xs font-600 hover:bg-[#173a8f] transition-all disabled:opacity-60"
                >
                  <Icon name={intvSaving ? 'ArrowPathIcon' : 'PlusIcon'} size={14} className={intvSaving ? 'animate-spin' : ''} />
                  {intvSaving ? 'Menyimpan…' : 'Simpan Intervensi'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}