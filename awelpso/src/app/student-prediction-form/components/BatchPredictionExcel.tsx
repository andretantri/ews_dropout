'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import { API_BASE_URL } from '@/lib/apiConfig';
import { FALLBACK_PRODI } from '@/lib/reference';
import { studentService, type StudentRow } from '@/lib/studentService';
import { toast } from 'sonner';

interface BatchResultItem {
  student_nim?: string;
  student_nama?: string;
  prediction: string;
  probability_dropout: number;
  risk_level: string;
  recommendation: string[];
  model_version?: string;
  detail?: any;
}

export default function BatchPredictionExcel() {
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [predicting, setPredicting] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [batchResults, setBatchResults] = useState<BatchResultItem[] | null>(null);
  const [summary, setSummary] = useState<{ high: number; medium: number; low: number } | null>(null);
  const [historySaveError, setHistorySaveError] = useState<string | null>(null);
  const [savingHistory, setSavingHistory] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    studentService.getAllStudents()
      .then(setStudents)
      .catch(() => {})
      .finally(() => setLoadingStudents(false));
  }, []);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return students;
    const q = studentSearch.toLowerCase();
    return students.filter(s =>
      s.nim.includes(q) || s.nama.toLowerCase().includes(q) || s.program_studi.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const toggleStudent = (id: string) => {
    setSelectedStudentIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAllFiltered = () => {
    const allSelected = filteredStudents.length > 0 && filteredStudents.every(s => selectedStudentIds.has(s.id));
    setSelectedStudentIds(prev => {
      const next = new Set(prev);
      if (allSelected) filteredStudents.forEach(s => next.delete(s.id));
      else filteredStudents.forEach(s => next.add(s.id));
      return next;
    });
  };

  const downloadPrefilledTemplate = () => {
    const chosen = students.filter(s => selectedStudentIds.has(s.id));
    if (chosen.length === 0) {
      toast.error('Pilih minimal 1 mahasiswa terlebih dahulu');
      return;
    }
    const headers = [
      'NIM', 'Nama', 'Program_Studi', 'Angkatan', 'Jenis_Kelamin',
      'Usia_Saat_Masuk', 'Status_Perkawinan', 'Jalur_Masuk', 'Waktu_Perkuliahan',
      'Kewarganegaraan', 'Mahasiswa_Internasional', 'Pendidikan_Ibu', 'Pendidikan_Ayah',
      'Pekerjaan_Ibu', 'Pekerjaan_Ayah', 'Stabilitas_Tempat_Tinggal', 'Kebutuhan_Dukungan_Akademik',
      'Riwayat_Tunggakan_UKT', 'Kelancaran_Pembayaran_UKT', 'Status_Beasiswa',
      'Aktivitas_Evaluasi_Sem1', 'Mata_Kuliah_Lulus_Sem1', 'Nilai_Akademik_Sem1', 'Mata_Kuliah_Tanpa_Evaluasi_Sem1',
      'Aktivitas_Evaluasi_Sem2', 'Mata_Kuliah_Lulus_Sem2', 'Nilai_Akademik_Sem2', 'Mata_Kuliah_Tanpa_Evaluasi_Sem2',
      'Motivasi_Belajar', 'Stres_Akademik', 'Niat_Berhenti_Kuliah',
    ];
    const rows = chosen.map(s => [
      s.nim,
      `"${s.nama.replace(/"/g, '""')}"`,
      `"${(s.program_studi || '').replace(/"/g, '""')}"`,
      s.angkatan || '2023',
      s.gender === 'P' ? '0' : '1',
      '19', '1', '1', '1', '1', '0', '3', '3', '1', '1', '1', '0', '0', '1', '0',
      '8', '8', String(s.ipk || 3.0), '0',
      '8', '8', String(s.ipk || 3.0), '0',
      '3', '2', '1',
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `template_batch_${chosen.length}_mahasiswa.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Template batch untuk ${chosen.length} mahasiswa berhasil diunduh`);
  };

  // Template CSV Generator
  const downloadTemplate = () => {
    const headers = [
      'NIM',
      'Nama',
      'Program_Studi',
      'Angkatan',
      'Jenis_Kelamin',
      'Usia_Saat_Masuk',
      'Status_Perkawinan',
      'Jalur_Masuk',
      'Waktu_Perkuliahan',
      'Kewarganegaraan',
      'Mahasiswa_Internasional',
      'Pendidikan_Ibu',
      'Pendidikan_Ayah',
      'Pekerjaan_Ibu',
      'Pekerjaan_Ayah',
      'Stabilitas_Tempat_Tinggal',
      'Kebutuhan_Dukungan_Akademik',
      'Riwayat_Tunggakan_UKT',
      'Kelancaran_Pembayaran_UKT',
      'Status_Beasiswa',
      'Aktivitas_Evaluasi_Sem1',
      'Mata_Kuliah_Lulus_Sem1',
      'Nilai_Akademik_Sem1',
      'Mata_Kuliah_Tanpa_Evaluasi_Sem1',
      'Aktivitas_Evaluasi_Sem2',
      'Mata_Kuliah_Lulus_Sem2',
      'Nilai_Akademik_Sem2',
      'Mata_Kuliah_Tanpa_Evaluasi_Sem2',
      'Motivasi_Belajar',
      'Stres_Akademik',
      'Niat_Berhenti_Kuliah',
    ];

    const sampleRows = [
      ['2023010001', 'Ahmad Fauzi', 'Teknik Informatika', '2023', '1', '19', '1', '1', '1', '1', '0', '3', '5', '1', '4', '1', '0', '1', '1', '0', '8', '7', '1.75', '0', '8', '6', '1.80', '0', '2', '4', '3'],
      ['2023010002', 'Siti Rahmawati', 'Akuntansi', '2023', '0', '18', '1', '1', '1', '1', '0', '5', '5', '1', '5', '1', '0', '0', '1', '1', '8', '8', '3.45', '0', '8', '8', '3.60', '0', '4', '2', '1'],
      ['2023010003', 'Budi Santoso', 'Teknik Mesin', '2023', '1', '20', '1', '3', '1', '1', '0', '4', '4', '3', '4', '2', '0', '0', '1', '0', '8', '7', '2.40', '0', '8', '7', '2.35', '0', '3', '3', '2'],
    ];

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), ...sampleRows.map(r => r.join(';'))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'template_prediksi_batch_awelpso.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Template CSV prediksi batch berhasil diunduh!');
  };

  // Parse CSV File di Browser
  const parseCSVText = (text: string) => {
    const lines = text.split(/\r\n|\n/).filter(line => line.trim().length > 0);
    if (lines.length < 2) throw new Error('File tidak memiliki data atau baris kosong');

    // Deteksi separator (; atau ,)
    const firstLine = lines[0];
    const separator = firstLine.includes(';') ? ';' : ',';

    const rawHeaders = firstLine.split(separator).map(h => h.trim().replace(/^"|"$/g, ''));

    const items: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(separator).map(p => p.trim().replace(/^"|"$/g, ''));
      if (parts.length < 2) continue;

      const row: Record<string, any> = {};
      rawHeaders.forEach((h, idx) => {
        row[h] = parts[idx] ?? '';
      });

      const num = (value: unknown, fallback?: number) => {
        const parsed = Number(value);
        return value !== undefined && value !== null && String(value).trim() !== '' && Number.isFinite(parsed)
          ? parsed
          : fallback;
      };

      const prodiMap: Record<string, number> = Object.fromEntries(
        Object.entries(FALLBACK_PRODI).map(([code, name]) => [name, Number(code)])
      );
      const prodiValue = row['Program_Studi'] || row['program_studi'];
      const prodiCode = typeof prodiValue === 'string'
        ? (prodiMap[prodiValue] ?? num(prodiValue))
        : num(prodiValue);
      const studentProgramStudi =
        typeof prodiValue === 'string'
          ? (prodiMap[prodiValue] ? prodiValue : FALLBACK_PRODI[Number(prodiValue)] || prodiValue)
          : FALLBACK_PRODI[Number(prodiValue)] || '';
      const evaluasiSem1 = num(row['Aktivitas_Evaluasi_Sem1'], undefined);
      const tanpaEvaluasiSem1 = num(row['Mata_Kuliah_Tanpa_Evaluasi_Sem1'], undefined);
      const evaluasiSem2 = num(row['Aktivitas_Evaluasi_Sem2'], undefined);
      const tanpaEvaluasiSem2 = num(row['Mata_Kuliah_Tanpa_Evaluasi_Sem2'], undefined);

      // Mapping ke field backend sesuai nama fitur model pada form mandiri
      items.push({
        student_nim: row['NIM'] || row['nim'] || row['student_nim'] || `MHS-${i}`,
        student_nama: row['Nama'] || row['nama'] || row['student_nama'] || `Mahasiswa ${i}`,
        student_program_studi: studentProgramStudi,
        student_angkatan: row['Angkatan'] || row['angkatan'] || '',
        status_perkawinan: num(row['Status_Perkawinan'], undefined),
        jalur_masuk_perguruan_tinggi: num(row['Jalur_Masuk'], undefined),
        program_studi: prodiCode,
        waktu_perkuliahan: num(row['Waktu_Perkuliahan'] || row['Kehadiran_Siang_Malam'], undefined),
        kewarganegaraan: num(row['Kewarganegaraan'], undefined),
        pendidikan_ibu: num(row['Pendidikan_Ibu'], undefined),
        pendidikan_ayah: num(row['Pendidikan_Ayah'], undefined),
        pekerjaan_ibu: num(row['Pekerjaan_Ibu'], undefined),
        pekerjaan_ayah: num(row['Pekerjaan_Ayah'], undefined),
        stabilitas_tempat_tinggal: num(row['Stabilitas_Tempat_Tinggal'], undefined),
        kebutuhan_dukungan_akademik_khusus: num(row['Kebutuhan_Dukungan_Akademik'], undefined),
        riwayat_tunggakan_ukt: num(row['Riwayat_Tunggakan_UKT'] || row['Tunggakan_UKT'], undefined),
        kelancaran_pembayaran_ukt: num(row['Kelancaran_Pembayaran_UKT'], undefined),
        jenis_kelamin: num(row['Jenis_Kelamin'] || row['gender'], undefined),
        status_beasiswa: num(row['Status_Beasiswa'] || row['Beasiswa'], undefined),
        usia_saat_masuk_kuliah: num(row['Usia_Saat_Masuk'] || row['Usia_Masuk'] || row['usia'], undefined),
        mahasiswa_internasional: num(row['Mahasiswa_Internasional'], undefined),
        mata_kuliah_diambil_semester_1:
          evaluasiSem1 !== undefined || tanpaEvaluasiSem1 !== undefined
            ? (evaluasiSem1 ?? 0) + (tanpaEvaluasiSem1 ?? 0)
            : num(row['Mata_Kuliah_Diambil_Sem1'], undefined),
        aktivitas_evaluasi_semester_1: evaluasiSem1,
        mata_kuliah_lulus_semester_1: num(row['Mata_Kuliah_Lulus_Sem1'] || row['SKS_Lulus_Sem1'], undefined),
        nilai_akademik_semester_1: num(row['Nilai_Akademik_Sem1'] || row['IP_Sem1'] || row['ip_sem1'], undefined),
        mata_kuliah_tanpa_evaluasi_semester_1: tanpaEvaluasiSem1,
        mata_kuliah_diambil_semester_2:
          evaluasiSem2 !== undefined || tanpaEvaluasiSem2 !== undefined
            ? (evaluasiSem2 ?? 0) + (tanpaEvaluasiSem2 ?? 0)
            : num(row['Mata_Kuliah_Diambil_Sem2'], undefined),
        aktivitas_evaluasi_semester_2: evaluasiSem2,
        mata_kuliah_lulus_semester_2: num(row['Mata_Kuliah_Lulus_Sem2'] || row['SKS_Lulus_Sem2'], undefined),
        nilai_akademik_semester_2: num(row['Nilai_Akademik_Sem2'] || row['IP_Sem2'] || row['ip_sem2'], undefined),
        mata_kuliah_tanpa_evaluasi_semester_2: tanpaEvaluasiSem2,
        motivasi_belajar: num(row['Motivasi_Belajar'], undefined),
        stres_akademik: num(row['Stres_Akademik'], undefined),
        niat_berhenti_kuliah: num(row['Niat_Berhenti_Kuliah'], undefined),
      });
    }

    return items;
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setBatchResults(null);
    setSummary(null);
    setHistorySaveError(null);
    setParsing(true);

    try {
      const text = await f.text();
      const parsed = parseCSVText(text);
      if (parsed.length === 0) {
        throw new Error('Tidak ada baris data yang valid ditemukan');
      }
      setPreviewData(parsed);
      toast.success(`Berhasil membaca ${parsed.length} data mahasiswa dari file!`);
    } catch (err: any) {
      toast.error('Gagal membaca file: ' + (err?.message || 'Format tidak didukung'));
      setFile(null);
      setPreviewData([]);
    } finally {
      setParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) {
      const input = fileInputRef.current;
      if (input) {
        const dt = new DataTransfer();
        dt.items.add(f);
        input.files = dt.files;
        handleFileChange({ target: input } as any);
      }
    }
  };

  const runBatchPrediction = async () => {
    if (previewData.length === 0) return;
    setPredicting(true);
    setHistorySaveError(null);

    try {
      const resp = await fetch(`${API_BASE_URL}/api/predict/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: previewData }),
      });

      if (!resp.ok) {
        throw new Error(`Server status ${resp.status}`);
      }

      const json = await resp.json();
      const results: BatchResultItem[] = json.results || [];
      if (!Array.isArray(results) || results.length !== previewData.length) {
        throw new Error('Jumlah hasil prediksi tidak sama dengan jumlah baris yang dikirim');
      }
      setBatchResults(results);

      let high = 0,
        med = 0,
        low = 0;
      results.forEach(r => {
        if (r.risk_level === 'High Risk') high++;
        else if (r.risk_level === 'Medium Risk') med++;
        else low++;
      });
      setSummary({ high, medium: med, low });

      await saveBatchHistory(results);
    } catch (err: any) {
      toast.error('Gagal menjalankan prediksi batch: ' + (err?.message || 'Pastikan backend aktif'));
    } finally {
      setPredicting(false);
    }
  };

  const saveBatchHistory = async (results: BatchResultItem[]) => {
    if (savingHistory) return;
    setSavingHistory(true);
    try {
      const records = results.map((result, index) => {
        const student = previewData[index];
        const ipSem1 = Number(student.nilai_akademik_semester_1);
        const ipSem2 = Number(student.nilai_akademik_semester_2);
        return {
          nim: student.student_nim,
          nama: student.student_nama,
          programStudi: student.student_program_studi,
          angkatan: student.student_angkatan,
          gender: Number(student.jenis_kelamin) === 0 ? 'P' : 'L',
          ipk: Number.isFinite(ipSem1) && Number.isFinite(ipSem2) ? (ipSem1 + ipSem2) / 2 : undefined,
          probability: result.probability_dropout,
          riskLevel: result.risk_level,
          prediction: result.prediction,
          modelVersion: result.model_version,
        };
      });
      const response = await fetch('/api/db/predictions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Gagal menyimpan hasil ke History');
      setHistorySaveError(null);
      const extra = body.accountsCreated > 0 ? ` (${body.accountsCreated} akun login Mahasiswa baru dibuat)` : '';
      toast.success(`${results.length} hasil prediksi berhasil disimpan ke History.${extra}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Kesalahan saat menyimpan ke History';
      setHistorySaveError(message);
      toast.error(`Prediksi selesai, tetapi gagal menyimpan ke History: ${message}`);
    } finally {
      setSavingHistory(false);
    }
  };

  const exportResultsToCSV = () => {
    if (!batchResults || batchResults.length === 0) return;

    const headers = ['NIM', 'Nama Mahasiswa', 'Prediksi', 'Probabilitas Dropout (%)', 'Tingkat Risiko', 'Rekomendasi Utama'];
    const rows = batchResults.map(r => [
      `"${r.student_nim || ''}"`,
      `"${r.student_nama || ''}"`,
      `"${r.prediction}"`,
      `"${(r.probability_dropout * 100).toFixed(2)}"`,
      `"${r.risk_level}"`,
      `"${(r.recommendation?.[0] || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `hasil_prediksi_batch_awelpso_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Action Header Card */}
      <div className="p-6 rounded-2xl bg-card border border-border shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-700 text-foreground flex items-center gap-2">
            <Icon name="DocumentChartBarIcon" size={22} className="text-primary" />
            Prediksi Massal (Batch) via File Excel / CSV
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Unggah berkas data mahasiswa untuk memprediksi risiko dropout secara simultan. Hasil yang berhasil diproses juga disimpan ke History Prediksi.
          </p>
        </div>
        {historySaveError && (
          <p className="text-xs text-rose-600 dark:text-rose-400">Hasil prediksi tampil di halaman ini tetapi belum masuk History. Penyimpanan gagal: {historySaveError}</p>
        )}

        <button
          onClick={downloadTemplate}
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-700 transition-all flex-shrink-0"
        >
          <Icon name="ArrowDownTrayIcon" size={16} />
          <span>Download Template Contoh</span>
        </button>
      </div>

      {/* Pilih Mahasiswa Terdaftar untuk Template Batch */}
      {!batchResults && (
        <div className="p-5 rounded-2xl bg-card border border-border shadow-card space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-sm font-700 text-foreground flex items-center gap-2">
                <Icon name="UsersIcon" size={16} className="text-primary" />
                1. Pilih Mahasiswa Terdaftar (Opsional — Isi Identitas Otomatis)
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Centang mahasiswa yang ingin diprediksi lalu unduh CSV agar NIM, Nama, Prodi, dan Angkatan tidak perlu diketik ulang.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadPrefilledTemplate}
              disabled={selectedStudentIds.size === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90 disabled:opacity-40 transition-all"
            >
              <Icon name="ArrowDownTrayIcon" size={14} />
              <span>Unduh Template ({selectedStudentIds.size} Mahasiswa)</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={studentSearch}
              onChange={e => setStudentSearch(e.target.value)}
              placeholder="Cari NIM, nama, atau prodi..."
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <button
              type="button"
              onClick={toggleAllFiltered}
              disabled={filteredStudents.length === 0}
              className="px-3 py-1.5 rounded-lg border border-border text-xs font-600 hover:bg-muted/60 disabled:opacity-40"
            >
              {filteredStudents.length > 0 && filteredStudents.every(s => selectedStudentIds.has(s.id))
                ? 'Batal Pilih Semua'
                : `Pilih Semua (${filteredStudents.length})`}
            </button>
          </div>

          {loadingStudents ? (
            <p className="text-xs text-muted-foreground py-2">Memuat daftar mahasiswa...</p>
          ) : filteredStudents.length === 0 ? (
            <p className="text-xs text-muted-foreground py-2">
              Belum ada mahasiswa terdaftar pada scope Anda. Silakan import master mahasiswa terlebih dahulu di menu Data Mahasiswa atau gunakan Template Contoh.
            </p>
          ) : (
            <div className="max-h-48 overflow-y-auto border border-border rounded-xl divide-y divide-border">
              {filteredStudents.map(s => (
                <label
                  key={s.id}
                  className="flex items-center gap-3 px-3 py-2 text-xs hover:bg-muted/40 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedStudentIds.has(s.id)}
                    onChange={() => toggleStudent(s.id)}
                    className="rounded border-border"
                  />
                  <span className="font-mono font-600 text-foreground w-24 flex-shrink-0">{s.nim}</span>
                  <span className="font-600 text-foreground flex-1 truncate">{s.nama}</span>
                  <span className="text-muted-foreground hidden sm:inline">{s.program_studi}</span>
                  <span className="text-muted-foreground">{s.angkatan}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upload Zone */}
      {!batchResults && (
        <div
          onDrop={handleDrop}
          onDragOver={e => e.preventDefault()}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
            file ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv,.txt"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
              <Icon name="CloudArrowUpIcon" size={32} />
            </div>
            {file ? (
              <>
                <p className="text-sm font-700 text-foreground">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(file.size / 1024).toFixed(1)} KB · Klik untuk mengganti berkas
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-700 text-foreground">Tarik & Lepas File CSV / Excel ke Sini</p>
                <p className="text-xs text-muted-foreground">
                  atau klik untuk memilih dari komputer Anda (gunakan template format resmi)
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Preview Data & Trigger Prediction */}
      {previewData.length > 0 && !batchResults && (
        <div className="p-6 rounded-2xl bg-card border border-border shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-700 text-foreground">
                Pratinjau Data ({previewData.length} Mahasiswa Siap Diproses)
              </h3>
              <p className="text-xs text-muted-foreground">
                Pastikan format dan nilai atribut telah sesuai sebelum menjalankan inferensi model AWEL-PSO.
              </p>
            </div>

            <button
              onClick={runBatchPrediction}
              disabled={predicting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-700 text-sm hover:bg-primary/90 transition-all shadow-md active:scale-95 disabled:opacity-50"
            >
              {predicting ? (
                <>
                  <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                  <span>Menganalisis dengan AWEL-PSO...</span>
                </>
              ) : (
                <>
                  <Icon name="PlayIcon" size={16} />
                  <span>Jalankan Prediksi ({previewData.length} Mahasiswa)</span>
                </>
              )}
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/40 border-b border-border text-muted-foreground font-600">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">NIM</th>
                  <th className="py-2.5 px-3">Nama</th>
                  <th className="py-2.5 px-3">IP Sem 1</th>
                  <th className="py-2.5 px-3">IP Sem 2</th>
                  <th className="py-2.5 px-3">Tunggakan UKT</th>
                  <th className="py-2.5 px-3">Beasiswa</th>
                  <th className="py-2.5 px-3">Stres Akademik</th>
                  <th className="py-2.5 px-3">Niat Berhenti</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {previewData.slice(0, 5).map((row, idx) => (
                  <tr key={idx} className="hover:bg-muted/20">
                    <td className="py-2 px-3 font-mono text-muted-foreground">{idx + 1}</td>
                    <td className="py-2 px-3 font-mono font-600 text-foreground">{row.student_nim}</td>
                    <td className="py-2 px-3 font-500 text-foreground">{row.student_nama}</td>
                    <td className="py-2 px-3 font-mono">{Number(row.nilai_akademik_semester_1).toFixed(2)}</td>
                    <td className="py-2 px-3 font-mono">{Number(row.nilai_akademik_semester_2).toFixed(2)}</td>
                    <td className="py-2 px-3">{row.riwayat_tunggakan_ukt === 1 ? 'Ada' : 'Tidak'}</td>
                    <td className="py-2 px-3">{row.status_beasiswa === 1 ? 'Penerima' : 'Tidak'}</td>
                    <td className="py-2 px-3">{row.stres_akademik}</td>
                    <td className="py-2 px-3">{row.niat_berhenti_kuliah}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {previewData.length > 5 && (
            <p className="text-[11px] text-muted-foreground text-center">
              Menampilkan 5 baris pertama dari {previewData.length} baris data yang akan diproses.
            </p>
          )}
        </div>
      )}

      {/* Results View */}
      {batchResults && (
        <div className="space-y-5 animate-slide-up">
          {/* Summary KPI Cards */}
          {summary && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-xl bg-card border border-border shadow-card">
                <p className="text-xs text-muted-foreground font-500">Total Dianalisis</p>
                <p className="text-2xl font-700 text-foreground mt-1">{batchResults.length}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">Model AWEL-PSO v1.0</p>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border shadow-card">
                <p className="text-xs text-muted-foreground font-500">High Risk (Prioritas)</p>
                <p className="text-2xl font-700 text-rose-600 dark:text-rose-400 mt-1">{summary.high}</p>
                <p className="text-[11px] text-rose-500 mt-0.5">Butuh konseling segera</p>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border shadow-card">
                <p className="text-xs text-muted-foreground font-500">Medium Risk</p>
                <p className="text-2xl font-700 text-amber-600 dark:text-amber-400 mt-1">{summary.medium}</p>
                <p className="text-[11px] text-amber-500 mt-0.5">Perlu pemantauan dosen wali</p>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border shadow-card">
                <p className="text-xs text-muted-foreground font-500">Low Risk (Aman)</p>
                <p className="text-2xl font-700 text-emerald-600 dark:text-emerald-400 mt-1">{summary.low}</p>
                <p className="text-[11px] text-emerald-500 mt-0.5">Kondisi akademik stabil</p>
              </div>
            </div>
          )}

          {/* Results Action Bar */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h3 className="text-base font-700 text-foreground">Hasil Prediksi Risiko Mahasiswa</h3>
            <div className="flex items-center gap-2">
              {historySaveError && (
                <button
                  onClick={() => saveBatchHistory(batchResults)}
                  disabled={savingHistory}
                  className="px-3.5 py-2 rounded-lg border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-600 hover:bg-amber-500/10"
                >
                  {savingHistory ? 'Menyimpan...' : 'Coba Simpan ke History Lagi'}
                </button>
              )}
              <button
                onClick={() => {
                  setBatchResults(null);
                  setPreviewData([]);
                  setFile(null);
                  setHistorySaveError(null);
                }}
                className="px-3.5 py-2 rounded-lg border border-border hover:bg-muted text-xs font-600 text-muted-foreground hover:text-foreground"
              >
                Unggah File Baru
              </button>
              <button
                onClick={exportResultsToCSV}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-700 transition-all shadow-sm"
              >
                <Icon name="ArrowDownTrayIcon" size={15} />
                <span>Export Hasil ke CSV</span>
              </button>
            </div>
          </div>

          {/* Result Table */}
          <div className="bg-card rounded-2xl border border-border shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/40 border-b border-border text-muted-foreground font-600">
                  <tr>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">NIM</th>
                    <th className="py-3 px-4">Nama Mahasiswa</th>
                    <th className="py-3 px-4">Prediksi</th>
                    <th className="py-3 px-4">Probabilitas</th>
                    <th className="py-3 px-4">Risk Level</th>
                    <th className="py-3 px-4">Rekomendasi Utama</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {batchResults.map((r, idx) => (
                    <tr key={idx} className="hover:bg-muted/20 transition-colors">
                      <td className="py-3 px-4 font-mono text-muted-foreground">{idx + 1}</td>
                      <td className="py-3 px-4 font-mono font-700 text-foreground">{r.student_nim}</td>
                      <td className="py-3 px-4 font-600 text-foreground">{r.student_nama}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-700 text-[11px] ${
                            r.prediction === 'Dropout'
                              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                          }`}
                        >
                          {r.prediction}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-700 text-foreground">
                        {(r.probability_dropout * 100).toFixed(1)}%
                      </td>
                      <td className="py-3 px-4">
                        <RiskBadge level={r.risk_level as any} size="sm" />
                      </td>
                      <td className="py-3 px-4 text-muted-foreground max-w-xs truncate" title={r.recommendation?.[0]}>
                        {r.recommendation?.[0] || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
