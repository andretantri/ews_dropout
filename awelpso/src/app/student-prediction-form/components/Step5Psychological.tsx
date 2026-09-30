'use client';

import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import type { PredictionFormValues } from './PredictionFormWizard';

interface Props {
  form: UseFormReturn<PredictionFormValues>;
}

const scaleOptions = [
  { value: '1', label: '1 — Sangat Rendah' },
  { value: '2', label: '2 — Rendah' },
  { value: '3', label: '3 — Sedang' },
  { value: '4', label: '4 — Tinggi' },
  { value: '5', label: '5 — Sangat Tinggi' },
];

export default function Step5Psychological({ form }: Props) {
  const { register, watch } = form;

  const motivasi = watch('motivasiBelajar');
  const stres = watch('stresAkademik');
  const niat = watch('niatBerhenti');

  const getMotivationLabel = (val: string) => {
    const map: Record<string, string> = { '1': 'Sangat Rendah', '2': 'Rendah', '3': 'Sedang', '4': 'Tinggi', '5': 'Sangat Tinggi' };
    return map[val] || 'Sedang';
  };

  const getStressColor = (val: string) => {
    if (val === '4' || val === '5') return 'text-risk-high';
    if (val === '3') return 'text-risk-medium';
    return 'text-risk-low';
  };

  const getNiatColor = (val: string) => {
    if (val === '4' || val === '5') return 'text-risk-high';
    if (val === '3') return 'text-risk-medium';
    return 'text-risk-low';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-700 text-foreground mb-1">Faktor Psikologis</h2>
        <p className="text-sm text-muted-foreground">Skala 1–5 (1 = sangat rendah, 5 = sangat tinggi), kecuali niat berhenti yang memakai skala 1–3</p>
      </div>

      <div className="p-3 rounded-lg bg-risk-medium border border-risk-medium">
        <p className="text-xs font-600 text-risk-medium flex items-center gap-2">
          ⚠ Faktor psikologis memiliki bobot signifikan dalam prediksi AWEL-PSO. Isi dengan jujur berdasarkan observasi dosen wali.
        </p>
      </div>

      {/* Motivasi Belajar */}
      <div className="p-4 rounded-xl border border-border bg-muted/20">
        <label className="block text-sm font-600 text-foreground mb-1">
          Motivasi Belajar — skala 1–5
        </label>
        <p className="text-xs text-muted-foreground mb-3">
          Seberapa besar motivasi mahasiswa untuk menyelesaikan studi (berdasarkan observasi dosen wali)
        </p>
        <div className="grid grid-cols-5 gap-2 mb-2">
          {[1, 2, 3, 4, 5].map(v => (
            <label
              key={`motivasi-${v}`}
              className={`flex flex-col items-center gap-1 p-2 rounded-lg border cursor-pointer transition-all ${
                motivasi === String(v)
                  ? 'border-[#1e40af] bg-[rgba(30,64,175,0.08)]' :'border-border bg-card hover:border-[rgba(30,64,175,0.4)]'
              }`}
            >
              <input type="radio" value={String(v)} className="sr-only" {...register('motivasiBelajar')} />
              <span className={`text-lg font-700 ${motivasi === String(v) ? 'text-[#1e40af]' : 'text-muted-foreground'}`}>{v}</span>
              <span className="text-xs text-center text-muted-foreground leading-tight hidden sm:block">
                {v === 1 ? 'Sangat\nRendah' : v === 2 ? 'Rendah' : v === 3 ? 'Sedang' : v === 4 ? 'Tinggi' : 'Sangat\nTinggi'}
              </span>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Dipilih: <span className="font-600 text-foreground">{getMotivationLabel(motivasi)}</span>
        </p>
      </div>

      {/* Stres Akademik */}
      <div className="p-4 rounded-xl border border-border bg-muted/20">
        <label className="block text-sm font-600 text-foreground mb-1">
          Tingkat Stres Akademik — skala 1–5
        </label>
        <p className="text-xs text-muted-foreground mb-3">
          Tingkat tekanan/stres yang dialami mahasiswa terkait beban akademik
        </p>
        <select
          className="w-full px-3 py-2.5 rounded-lg border border-border bg-card text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
          {...register('stresAkademik')}
        >
          {scaleOptions.map(o => (
            <option key={`stres-${o.value}`} value={o.value}>{o.label}</option>
          ))}
        </select>
        {stres && (
          <p className={`text-xs mt-1.5 font-600 ${getStressColor(stres)}`}>
            {stres === '4' || stres === '5' ? '⚠ Stres tinggi — faktor risiko signifikan' :
             stres === '3'? '~ Stres sedang — perlu dipantau' : '✓ Stres terkendali'}
          </p>
        )}
      </div>

      {/* Niat Berhenti */}
      <div className="p-4 rounded-xl border border-border bg-muted/20">
        <label className="block text-sm font-600 text-foreground mb-1">
          Niat / Intensi Berhenti Kuliah — skala 1–3
        </label>
        <p className="text-xs text-muted-foreground mb-3">
          Apakah mahasiswa pernah mengungkapkan niat atau keinginan untuk berhenti kuliah (1 = tidak pernah, 3 = sering)
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { value: '1', label: 'Tidak Pernah', desc: 'Tidak ada indikasi' },
            { value: '2', label: 'Pernah Sesekali', desc: 'Indikasi ringan' },
            { value: '3', label: 'Sering', desc: 'Indikasi kuat' },
          ].map(opt => (
            <label
              key={`niat-${opt.value}`}
              className={`flex flex-col p-3 rounded-lg border cursor-pointer transition-all ${
                niat === opt.value
                  ? opt.value === '3' ?'border-risk-high bg-risk-high'
                    : opt.value === '2' ?'border-risk-medium bg-risk-medium' :'border-[#1e40af] bg-[rgba(30,64,175,0.08)]' :'border-border bg-card hover:border-[rgba(30,64,175,0.4)]'
              }`}
            >
              <input type="radio" value={opt.value} className="sr-only" {...register('niatBerhenti')} />
              <span className={`text-sm font-600 ${
                niat === opt.value
                  ? opt.value === '3' ? 'text-risk-high' : opt.value === '2' ? 'text-risk-medium' : 'text-[#1e40af]' :'text-foreground'
              }`}>{opt.label}</span>
              <span className="text-xs text-muted-foreground mt-0.5">{opt.desc}</span>
            </label>
          ))}
        </div>
        {niat && (
          <p className={`text-xs mt-2 font-600 ${getNiatColor(niat)}`}>
            {niat === '3' ? '⚠ Indikasi kuat — perlu perhatian segera' :
             niat === '2'? '~ Perlu pemantauan lebih lanjut' : '✓ Tidak ada indikasi niat berhenti'}
          </p>
        )}
      </div>

      {/* Additional notes */}
      <div>
        <label className="block text-sm font-600 text-foreground mb-1.5">
          Catatan Tambahan Dosen Wali (Opsional)
        </label>
        <p className="text-xs text-muted-foreground mb-2">
          Informasi tambahan yang relevan untuk konteks prediksi (tidak dikirim ke model)
        </p>
        <textarea
          rows={3}
          placeholder="Contoh: Mahasiswa sempat tidak hadir 3 minggu berturut-turut karena sakit keluarga..."
          className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all resize-none"
        />
      </div>
    </div>
  );
}