'use client';

import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import type { PredictionFormValues } from './PredictionFormWizard';

interface Props {
  form: UseFormReturn<PredictionFormValues>;
}

export default function Step3Demographic({ form }: Props) {
  const { register, formState: { errors } } = form;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-700 text-foreground mb-1">Faktor Demografi</h2>
        <p className="text-sm text-muted-foreground">Data pribadi dan latar belakang mahasiswa</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="gender" className="block text-sm font-600 text-foreground mb-1.5">Gender</label>
          <select id="gender" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('gender')}>
            <option value="1">Laki-laki</option>
            <option value="0">Perempuan</option>
          </select>
        </div>

        <div>
          <label htmlFor="usia" className="block text-sm font-600 text-foreground mb-1.5">
            Usia saat Pendaftaran <span className="text-accent">*</span>
          </label>
          <p className="text-xs text-muted-foreground mb-2">Rentang valid 15–60 tahun</p>
          <input
            id="usia"
            type="number"
            min="15"
            max="60"
            placeholder="Contoh: 19"
            className={`w-full px-3 py-2.5 rounded-lg border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all ${errors.usia ? 'border-accent' : 'border-border'}`}
            {...register('usia', {
              required: 'Usia wajib diisi',
              min: { value: 15, message: 'Usia minimum 15 tahun' },
              max: { value: 60, message: 'Usia maksimum 60 tahun' },
            })}
          />
          {errors.usia && <p className="text-xs text-accent mt-1">{errors.usia.message}</p>}
        </div>

        <div>
          <label htmlFor="statusPerkawinan" className="block text-sm font-600 text-foreground mb-1.5">Status Perkawinan</label>
          <select id="statusPerkawinan" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('statusPerkawinan')}>
            <option value="1">Belum Menikah</option>
            <option value="2">Menikah</option>
            <option value="3">Janda/Duda</option>
            <option value="4">Cerai</option>
          </select>
        </div>

        <div>
          <label htmlFor="kewarganegaraan" className="block text-sm font-600 text-foreground mb-1.5">Kewarganegaraan</label>
          <select id="kewarganegaraan" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('kewarganegaraan')}>
            <option value="1">WNI (Indonesia)</option>
            <option value="2">WNA (Asing)</option>
          </select>
        </div>

        <div>
          <label htmlFor="jalurMasuk" className="block text-sm font-600 text-foreground mb-1.5">Jalur Masuk Perguruan Tinggi</label>
          <select id="jalurMasuk" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('jalurMasuk')}>
            <option value="1">SNBP / Undangan</option>
            <option value="2">SNBT / Ujian Tulis</option>
            <option value="3">Mandiri</option>
            <option value="4">Perpindahan</option>
          </select>
        </div>

        <div>
          <label htmlFor="kehadiranSiangMalam" className="block text-sm font-600 text-foreground mb-1.5">Kehadiran Siang/Malam</label>
          <select id="kehadiranSiangMalam" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('kehadiranSiangMalam')}>
            <option value="1">Siang (Reguler)</option>
            <option value="0">Malam (Karyawan)</option>
          </select>
        </div>

        <div>
          <label htmlFor="internasional" className="block text-sm font-600 text-foreground mb-1.5">Mahasiswa Internasional</label>
          <select id="internasional" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('internasional')}>
            <option value="0">Tidak</option>
            <option value="1">Ya</option>
          </select>
        </div>

        <div>
          <label htmlFor="kebutuhanKhusus" className="block text-sm font-600 text-foreground mb-1.5">Kebutuhan Pendidikan Khusus</label>
          <select id="kebutuhanKhusus" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('kebutuhanKhusus')}>
            <option value="0">Tidak</option>
            <option value="1">Ya</option>
          </select>
        </div>

        <div>
          <label htmlFor="pengungsi" className="block text-sm font-600 text-foreground mb-1.5">Status Pengungsi</label>
          <select id="pengungsi" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('pengungsi')}>
            <option value="0">Tidak</option>
            <option value="1">Ya</option>
          </select>
        </div>

        <div>
          <label htmlFor="modePreviousApp" className="block text-sm font-600 text-foreground mb-1.5">Mode Aplikasi Sebelumnya</label>
          <select id="modePreviousApp" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('modePreviousApp')}>
            <option value="1">Pertama kali</option>
            <option value="2">Pindahan</option>
            <option value="3">Lainnya</option>
          </select>
        </div>
      </div>
    </div>
  );
}