'use client';

import React, { useState, useRef } from 'react';
import Icon from '@/components/ui/AppIcon';
import Modal from '@/components/ui/Modal';
import { studentService } from '@/lib/studentService';
import { toast } from 'sonner';

interface ImportResult {
  inserted: number;
  skipped: number;
  total: number;
  errors?: string[];
}

interface DatasetImportProps {
  onImportComplete: () => void;
  currentCount: number;
}

export default function DatasetImport({ onImportComplete, currentCount }: DatasetImportProps) {
  const [file, setFile] = useState<File | null>(null);
  const [clearExisting, setClearExisting] = useState(true);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearing, setClearing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadDatasetTemplate = () => {
    // 75 nama kolom resmi dataset PKL AWEL-PSO
    const headers = [
      'Status_Perkawinan',
      'Jalur_Masuk_Perguruan_Tinggi',
      'Prioritas_Pilihan_Program_Studi',
      'Program_Studi',
      'Waktu_Perkuliahan',
      'Pendidikan_Terakhir',
      'Kewarganegaraan',
      'Pendidikan_Ibu',
      'Pendidikan_Ayah',
      'Pekerjaan_Ibu',
      'Pekerjaan_Ayah',
      'Stabilitas_Tempat_Tinggal',
      'Kebutuhan_Dukungan_Akademik_Khusus',
      'Riwayat_Tunggakan_UKT',
      'Kelancaran_Pembayaran_UKT',
      'Jenis_Kelamin',
      'Status_Beasiswa',
      'Usia_Saat_Masuk_Kuliah',
      'Mahasiswa_Internasional',
      'SKS_Rekognisi_Semester_1',
      'Mata_Kuliah_Diambil_Semester_1',
      'Aktivitas_Evaluasi_Semester_1',
      'Mata_Kuliah_Lulus_Semester_1',
      'Nilai_Akademik_Semester_1',
      'Mata_Kuliah_Tanpa_Evaluasi_Semester_1',
      'SKS_Rekognisi_Semester_2',
      'Mata_Kuliah_Diambil_Semester_2',
      'Aktivitas_Evaluasi_Semester_2',
      'Mata_Kuliah_Lulus_Semester_2',
      'Nilai_Akademik_Semester_2',
      'Mata_Kuliah_Tanpa_Evaluasi_Semester_2',
      'Motivasi_Belajar',
      'Stres_Akademik',
      'Niat_Berhenti_Kuliah',
      'mb1', 'mb2', 'mb3', 'mb4',
      'sa1', 'sa2', 'sa3', 'sa4',
      'nbk1', 'nbk2', 'nbk3', 'nbk4',
      'rk1', 'rk2', 'rk3', 'rk4',
      'pm1', 'pm2', 'pm3', 'pm4',
      'bp1', 'bp2', 'bp3', 'bp4',
      'ei1', 'ei2', 'ei3', 'ei4',
      'bg1', 'bg2', 'bg3', 'bg4',
      'skor_mb', 'skor_sa', 'skor_nbk', 'skor_rk', 'skor_pm', 'skor_bp', 'skor_ei', 'skor_bg',
      'Status_Mahasiswa', // Wajib: Dropout atau Graduate
    ];

    // Contoh baris data sampel
    const sampleRow = [
      '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '1', '0', '1', '0', '1', '0', '19', '0',
      '0', '8', '8', '5', '2.15', '0',
      '0', '8', '8', '4', '1.95', '0',
      '2.5', '3.8', '3.4',
      '2', '3', '2', '3',
      '4', '4', '3', '4',
      '3', '4', '3', '4',
      '2', '2', '3', '2',
      '3', '3', '2', '3',
      '2', '3', '2', '3',
      '3', '3', '3', '4',
      '2', '2', '3', '2',
      '10', '15', '14', '9', '11', '10', '13', '9',
      'Dropout',
    ];

    const sampleRow2 = [
      '1', '1', '1', '2', '1', '1', '1', '2', '2', '2', '2', '1', '0', '0', '1', '0', '1', '18', '0',
      '0', '8', '8', '8', '3.75', '0',
      '0', '8', '8', '8', '3.80', '0',
      '4.5', '1.8', '1.2',
      '4', '5', '4', '5',
      '2', '1', '2', '2',
      '1', '1', '2', '1',
      '4', '4', '5', '4',
      '4', '4', '4', '5',
      '4', '5', '4', '4',
      '4', '5', '4', '4',
      '4', '4', '5', '4',
      '18', '7', '5', '17', '17', '17', '17', '17',
      'Graduate',
    ];

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), sampleRow.join(';'), sampleRow2.join(';')].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'template_dataset_awelpso_75kolom.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Template CSV 75 Kolom berhasil diunduh!');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setResult(null);
    setError(null);
  };

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('clearExisting', String(clearExisting));

      const res = await fetch('/api/db/dataset', {
        method: 'POST',
        body: formData,
      });

      const json = await res.json();

      if (!res.ok || json.error) {
        setError(json.error ?? 'Import gagal');
      } else {
        setResult(json as ImportResult);
        toast.success(`Import berhasil! ${json.inserted?.toLocaleString('id-ID')} data diimpor.`);
        onImportComplete();
      }
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message ?? 'Terjadi kesalahan saat import');
    } finally {
      setImporting(false);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      const res = await studentService.clearAllDataset();
      if (res.success) {
        toast.success('Database berhasil dikosongkan!');
        setShowClearModal(false);
        onImportComplete();
      } else {
        toast.error(res.message);
      }
    } catch (err: any) {
      toast.error('Gagal mengosongkan database: ' + (err?.message || 'Error'));
    } finally {
      setClearing(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f && (f.name.endsWith('.csv') || f.type === 'text/csv')) {
      setFile(f);
      setResult(null);
      setError(null);
    }
  };

  return (
    <div className="bg-card rounded-2xl border border-border shadow-card p-6 space-y-6">
      {/* Header with Template Button & Clear DB */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary flex-shrink-0">
            <Icon name="ArrowUpTrayIcon" size={24} />
          </div>
          <div>
            <h3 className="text-base font-700 text-foreground">Import & Sinkronisasi Dataset Riil</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Unggah file CSV dataset mahasiswa vokasi (75 atribut dengan separator titik koma).
              {currentCount > 0 && (
                <span className="ml-1 text-primary font-700">
                  Saat ini terdapat {currentCount.toLocaleString('id-ID')} data aktif di database.
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={downloadDatasetTemplate}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-primary/40 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-700 transition-all shadow-sm"
          >
            <Icon name="ArrowDownTrayIcon" size={16} />
            <span>Download Template CSV (75 Kolom)</span>
          </button>

          <button
            onClick={() => setShowClearModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-700 transition-all shadow-sm"
          >
            <Icon name="TrashIcon" size={16} />
            <span>Kosongkan Seluruh Data</span>
          </button>
        </div>
      </div>

      {/* Drop zone */}
      <div
        onDrop={handleDrop}
        onDragOver={e => e.preventDefault()}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
          file ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="hidden"
        />
        {file ? (
          <div className="flex flex-col items-center gap-2">
            <div className="p-3.5 rounded-2xl bg-primary/10 text-primary">
              <Icon name="DocumentTextIcon" size={32} />
            </div>
            <p className="font-700 text-foreground text-sm">{file.name}</p>
            <p className="text-xs text-muted-foreground">
              {(file.size / 1024 / 1024).toFixed(2)} MB · Klik untuk memilih berkas lain
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <div className="p-4 rounded-2xl bg-muted/60 text-muted-foreground">
              <Icon name="CloudArrowUpIcon" size={36} />
            </div>
            <p className="font-700 text-foreground text-sm">Drag & drop berkas CSV dataset Anda ke sini</p>
            <p className="text-xs text-muted-foreground">atau klik untuk mencari berkas di komputer Anda</p>
            <span className="text-[11px] text-muted-foreground/80 mt-1 px-3 py-1 bg-muted/50 rounded-full font-mono">
              Format: Semicolon (;) delimited · Kolom Status_Mahasiswa (Dropout/Graduate)
            </span>
          </div>
        )}
      </div>

      {/* Options */}
      <div className="flex items-center gap-3 p-3.5 rounded-xl bg-muted/30 border border-border">
        <input
          type="checkbox"
          id="clear-existing"
          checked={clearExisting}
          onChange={e => setClearExisting(e.target.checked)}
          className="rounded border-border accent-primary w-4 h-4"
        />
        <label htmlFor="clear-existing" className="text-xs text-foreground cursor-pointer select-none">
          <span className="font-700">Gantikan data lama secara otomatis sebelum import</span>
          <span className="text-muted-foreground ml-1.5">(Direkomendasikan agar dataset tidak terduplikasi)</span>
        </label>
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400">
          <Icon name="ExclamationTriangleIcon" size={18} className="flex-shrink-0 mt-0.5" />
          <p className="text-xs font-500">{error}</p>
        </div>
      )}

      {/* Success result */}
      {result && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300">
          <Icon name="CheckCircleIcon" size={20} className="flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-sm font-700">Import Berhasil!</p>
            <p className="text-xs text-muted-foreground">
              <strong className="text-foreground">{result.inserted.toLocaleString('id-ID')}</strong> baris data berhasil dimasukkan ke database.
              {result.skipped > 0 && ` (${result.skipped} baris dilewati karena format tidak cocok)`}
            </p>
          </div>
        </div>
      )}

      {/* Import Button */}
      <button
        onClick={handleImport}
        disabled={!file || importing}
        className="w-full flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-primary text-primary-foreground font-700 text-sm hover:bg-primary/90 transition-all shadow-md active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {importing ? (
          <>
            <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            <span>Mengimpor Dataset ke database... (Batch 200 baris)</span>
          </>
        ) : (
          <>
            <Icon name="ArrowUpTrayIcon" size={18} />
            <span>Mulai Import Dataset Riil</span>
          </>
        )}
      </button>

      {/* Confirmation Modal to Clear Database */}
      <Modal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        title="Konfirmasi Pengosongan Database"
        size="sm"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 space-y-1">
            <div className="flex items-center gap-2">
              <Icon name="ExclamationTriangleIcon" size={18} />
              <strong className="text-xs uppercase tracking-wider font-700">Peringatan Kritis</strong>
            </div>
            <p className="text-xs leading-relaxed text-foreground">
              Tindakan ini akan <strong>menghapus seluruh {currentCount.toLocaleString('id-ID')} data mahasiswa</strong> di tabel <code>student_dataset</code> serta riwayat prediksi sebelumnya agar Anda dapat mengunggah dataset yang sepenuhnya baru dan riil.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              onClick={() => setShowClearModal(false)}
              className="px-4 py-2 rounded-lg border border-border text-xs font-600 text-foreground hover:bg-muted"
            >
              Batal
            </button>
            <button
              onClick={handleClearAll}
              disabled={clearing}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-700 shadow-sm disabled:opacity-50"
            >
              {clearing ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Menghapus...</span>
                </>
              ) : (
                <>
                  <Icon name="TrashIcon" size={14} />
                  <span>Ya, Kosongkan Keseluruhan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
