'use client';

import React, { useState, useRef } from 'react';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import { API_BASE_URL } from '@/lib/apiConfig';
import { toast } from 'sonner';

interface BatchResultItem {
  student_nim?: string;
  student_nama?: string;
  prediction: string;
  probability_dropout: number;
  risk_level: string;
  recommendation: string[];
  detail?: any;
}

export default function BatchPredictionExcel() {
  const [file, setFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [predicting, setPredicting] = useState(false);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [batchResults, setBatchResults] = useState<BatchResultItem[] | null>(null);
  const [summary, setSummary] = useState<{ high: number; medium: number; low: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Template CSV Generator
  const downloadTemplate = () => {
    const headers = [
      'NIM',
      'Nama',
      'Jenis_Kelamin', // 1=Laki-laki, 0=Perempuan
      'Usia_Masuk',
      'Beasiswa', // 1=Ya, 0=Tidak
      'Tunggakan_UKT', // 1=Ada, 0=Tidak Ada
      'Nilai_Akademik_Sem1', // IP 0-4
      'Nilai_Akademik_Sem2',
      'SKS_Lulus_Sem1',
      'SKS_Lulus_Sem2',
      'Motivasi_Belajar', // Skala 1-5
      'Stres_Akademik', // Skala 1-5
      'Niat_Berhenti_Kuliah', // Skala 1-5
    ];

    const sampleRows = [
      ['202301001', 'Ahmad Fauzi', '1', '19', '0', '1', '1.75', '1.80', '12', '10', '2.1', '4.2', '3.8'],
      ['202301002', 'Siti Rahmawati', '0', '18', '1', '0', '3.45', '3.60', '20', '20', '4.5', '2.0', '1.2'],
      ['202301003', 'Budi Santoso', '1', '20', '0', '0', '2.40', '2.35', '16', '14', '3.0', '3.1', '2.5'],
      ['202301004', 'Dewi Lestari', '0', '18', '0', '1', '2.10', '2.05', '14', '12', '2.5', '3.8', '3.2'],
      ['202301005', 'Reza Pratama', '1', '19', '1', '0', '3.80', '3.75', '22', '22', '4.8', '1.5', '1.0'],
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

      // Mapping ke backend fields
      items.push({
        student_nim: row['NIM'] || row['nim'] || `MHS-${i}`,
        student_nama: row['Nama'] || row['nama'] || `Mahasiswa ${i}`,
        jenis_kelamin: Number(row['Jenis_Kelamin'] || row['gender'] || 1),
        usia_saat_masuk_kuliah: Number(row['Usia_Masuk'] || row['usia'] || 19),
        status_beasiswa: Number(row['Beasiswa'] || row['beasiswa'] || 0),
        riwayat_tunggakan_ukt: Number(row['Tunggakan_UKT'] || row['tunggakan'] || 0),
        nilai_akademik_semester_1: Number(row['Nilai_Akademik_Sem1'] || row['ip_sem1'] || 2.5),
        nilai_akademik_semester_2: Number(row['Nilai_Akademik_Sem2'] || row['ip_sem2'] || 2.5),
        mata_kuliah_lulus_semester_1: Number(row['SKS_Lulus_Sem1'] || 18),
        mata_kuliah_lulus_semester_2: Number(row['SKS_Lulus_Sem2'] || 18),
        motivasi_belajar: Number(row['Motivasi_Belajar'] || 3.0),
        stres_akademik: Number(row['Stres_Akademik'] || 2.5),
        niat_berhenti_kuliah: Number(row['Niat_Berhenti_Kuliah'] || 2.0),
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

      toast.success(`Prediksi selesai! ${results.length} mahasiswa berhasil dianalisis.`);
    } catch (err: any) {
      toast.error('Gagal menjalankan prediksi batch: ' + (err?.message || 'Pastikan backend aktif'));
    } finally {
      setPredicting(false);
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
            Unggah berkas data mahasiswa untuk memprediksi risiko dropout secara simultan menggunakan model ensemble AWEL-PSO.
          </p>
        </div>

        <button
          onClick={downloadTemplate}
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-700 transition-all flex-shrink-0"
        >
          <Icon name="ArrowDownTrayIcon" size={16} />
          <span>Download Template CSV</span>
        </button>
      </div>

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
              <button
                onClick={() => {
                  setBatchResults(null);
                  setPreviewData([]);
                  setFile(null);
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
