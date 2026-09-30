'use client';

import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import type { PredictionFormValues } from './PredictionFormWizard';

interface Props {
  form: UseFormReturn<PredictionFormValues>;
}

const prodiOptions = [
  'Teknik Informatika',
  'Akuntansi',
  'Teknik Mesin',
  'Manajemen Bisnis',
  'Teknik Elektro',
];

export default function Step1Identity({ form }: Props) {
  const { register, formState: { errors } } = form;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-700 text-foreground mb-1">Identitas Mahasiswa</h2>
        <p className="text-sm text-muted-foreground">Masukkan data identitas dasar mahasiswa</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="nim" className="block text-sm font-600 text-foreground mb-1.5">
            NIM <span className="text-accent">*</span>
          </label>
          <p className="text-xs text-muted-foreground mb-2">Wajib tepat 10 digit angka (0–9), tanpa spasi, titik, atau huruf</p>
          <input
            id="nim"
            type="text"
            inputMode="numeric"
            maxLength={10}
            placeholder="Contoh: 2023310001"
            className={`w-full px-3 py-2.5 rounded-lg border bg-input text-foreground text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all ${errors.nim ? 'border-accent' : 'border-border'}`}
            {...register('nim', {
              required: 'NIM wajib diisi',
              pattern: { value: /^\d{10}$/, message: 'NIM harus tepat 10 digit angka (contoh: 2023310001)' },
              onChange: (e) => {
                e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
              },
            })}
          />
          {errors.nim && <p className="text-xs text-accent mt-1">{errors.nim.message}</p>}
        </div>

        <div>
          <label htmlFor="nama" className="block text-sm font-600 text-foreground mb-1.5">
            Nama Lengkap <span className="text-accent">*</span>
          </label>
          <p className="text-xs text-muted-foreground mb-2">Sesuai KTP / dokumen resmi</p>
          <input
            id="nama"
            type="text"
            placeholder="Nama lengkap mahasiswa"
            className={`w-full px-3 py-2.5 rounded-lg border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all ${errors.nama ? 'border-accent' : 'border-border'}`}
            {...register('nama', {
              required: 'Nama wajib diisi',
              minLength: { value: 3, message: 'Nama minimal 3 karakter' },
            })}
          />
          {errors.nama && <p className="text-xs text-accent mt-1">{errors.nama.message}</p>}
        </div>

        <div>
          <label htmlFor="programStudi" className="block text-sm font-600 text-foreground mb-1.5">
            Program Studi <span className="text-accent">*</span>
          </label>
          <p className="text-xs text-muted-foreground mb-2">Program studi yang diambil mahasiswa</p>
          <select
            id="programStudi"
            className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
            {...register('programStudi', { required: 'Program studi wajib dipilih' })}
          >
            {prodiOptions.map(p => (
              <option key={`prodi-opt-${p}`} value={p}>{p}</option>
            ))}
          </select>
          {errors.programStudi && <p className="text-xs text-accent mt-1">{errors.programStudi.message}</p>}
        </div>

        <div>
          <label htmlFor="angkatan" className="block text-sm font-600 text-foreground mb-1.5">
            Angkatan <span className="text-accent">*</span>
          </label>
          <p className="text-xs text-muted-foreground mb-2">Tahun pertama masuk perguruan tinggi</p>
          <select
            id="angkatan"
            className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all"
            {...register('angkatan', { required: 'Angkatan wajib dipilih' })}
          >
            {['2020', '2021', '2022', '2023', '2024', '2025', '2026'].map(y => (
              <option key={`angkatan-${y}`} value={y}>{y}</option>
            ))}
          </select>
          {errors.angkatan && <p className="text-xs text-accent mt-1">{errors.angkatan.message}</p>}
        </div>
      </div>

      <div className="p-3 rounded-lg bg-[rgba(30,64,175,0.05)] border border-[rgba(30,64,175,0.2)]">
        <p className="text-xs text-[#1e40af] font-500 flex items-center gap-2">
          <span>ℹ</span>
          Data identitas digunakan untuk pelaporan dan tidak dikirim ke model prediksi AWEL-PSO.
        </p>
      </div>
    </div>
  );
}