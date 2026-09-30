'use client';

import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import type { PredictionFormValues } from './PredictionFormWizard';

interface Props {
  form: UseFormReturn<PredictionFormValues>;
}

export default function Step2Academic({ form }: Props) {
  const { register, formState: { errors } } = form;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-700 text-foreground mb-1">Faktor Akademik</h2>
        <p className="text-sm text-muted-foreground">Data kinerja akademik 2 semester terakhir</p>
      </div>

      {/* IP Semester */}
      <div>
        <h3 className="text-sm font-600 text-foreground mb-1 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[rgba(30,64,175,0.08)] flex items-center justify-center text-xs text-[#1e40af] font-700">1</span>
          Indeks Prestasi (IP) — skala 0,00–4,00
        </h3>
        <p className="text-xs text-muted-foreground mb-3">Gunakan titik sebagai pemisah desimal, contoh: 3.25</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="ipSem1" className="block text-sm font-500 text-foreground mb-1">
              IP Semester 1 <span className="text-accent">*</span>
            </label>
            <input
              id="ipSem1"
              type="number"
              step="0.01"
              min="0"
              max="4"
              placeholder="0.00 – 4.00"
              className={`w-full px-3 py-2.5 rounded-lg border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all ${errors.ipSem1 ? 'border-accent' : 'border-border'}`}
              {...register('ipSem1', {
                required: 'IP Semester 1 wajib diisi',
                min: { value: 0, message: 'IP minimum 0' },
                max: { value: 4, message: 'IP maksimum 4.00' },
              })}
            />
            {errors.ipSem1 && <p className="text-xs text-accent mt-1">{errors.ipSem1.message}</p>}
          </div>
          <div>
            <label htmlFor="ipSem2" className="block text-sm font-500 text-foreground mb-1">
              IP Semester 2 <span className="text-accent">*</span>
            </label>
            <input
              id="ipSem2"
              type="number"
              step="0.01"
              min="0"
              max="4"
              placeholder="0.00 – 4.00"
              className={`w-full px-3 py-2.5 rounded-lg border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all ${errors.ipSem2 ? 'border-accent' : 'border-border'}`}
              {...register('ipSem2', {
                required: 'IP Semester 2 wajib diisi',
                min: { value: 0, message: 'IP minimum 0' },
                max: { value: 4, message: 'IP maksimum 4.00' },
              })}
            />
            {errors.ipSem2 && <p className="text-xs text-accent mt-1">{errors.ipSem2.message}</p>}
          </div>
        </div>
      </div>

      {/* SKS */}
      <div>
        <h3 className="text-sm font-600 text-foreground mb-1 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[rgba(30,64,175,0.08)] flex items-center justify-center text-xs text-[#1e40af] font-700">2</span>
          Satuan Kredit Semester (SKS) — 0–24 per semester
        </h3>
        <p className="text-xs text-muted-foreground mb-3">SKS disetujui tidak boleh melebihi SKS terdaftar</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="sksSem1" className="block text-sm font-500 text-foreground mb-1">SKS Terdaftar Sem 1 (0–24)</label>
            <input id="sksSem1" type="number" min="0" max="24" placeholder="0–24" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('sksSem1', { required: 'Wajib diisi', min: { value: 0, message: 'SKS minimum 0' }, max: { value: 24, message: 'SKS maksimum 24' } })} />
            {errors.sksSem1 && <p className="text-xs text-accent mt-1">{errors.sksSem1.message}</p>}
          </div>
          <div>
            <label htmlFor="sksSem2" className="block text-sm font-500 text-foreground mb-1">SKS Terdaftar Sem 2 (0–24)</label>
            <input id="sksSem2" type="number" min="0" max="24" placeholder="0–24" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('sksSem2', { required: 'Wajib diisi', min: { value: 0, message: 'SKS minimum 0' }, max: { value: 24, message: 'SKS maksimum 24' } })} />
            {errors.sksSem2 && <p className="text-xs text-accent mt-1">{errors.sksSem2.message}</p>}
          </div>
          <div>
            <label htmlFor="sksDisetujuiSem1" className="block text-sm font-500 text-foreground mb-1">SKS Disetujui Sem 1 (0–24)</label>
            <input id="sksDisetujuiSem1" type="number" min="0" max="24" placeholder="0–24" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('sksDisetujuiSem1', { min: { value: 0, message: 'SKS minimum 0' }, max: { value: 24, message: 'SKS maksimum 24' } })} />
          </div>
          <div>
            <label htmlFor="sksDisetujuiSem2" className="block text-sm font-500 text-foreground mb-1">SKS Disetujui Sem 2 (0–24)</label>
            <input id="sksDisetujuiSem2" type="number" min="0" max="24" placeholder="0–24" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('sksDisetujuiSem2', { min: { value: 0, message: 'SKS minimum 0' }, max: { value: 24, message: 'SKS maksimum 24' } })} />
          </div>
        </div>
      </div>

      {/* Evaluasi */}
      <div>
        <h3 className="text-sm font-600 text-foreground mb-1 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[rgba(30,64,175,0.08)] flex items-center justify-center text-xs text-[#1e40af] font-700">3</span>
          Aktivitas Evaluasi — jumlah mata kuliah (≥ 0)
        </h3>
        <p className="text-xs text-muted-foreground mb-3">Isi 0 bila tidak ada mata kuliah pada kategori tersebut. Jumlah MK lulus dipakai model (bukan SKS).</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="mkLulusSem1" className="block text-sm font-500 text-foreground mb-1">MK Lulus Sem 1 (jumlah MK)</label>
            <input id="mkLulusSem1" type="number" min="0" max="20" placeholder="Contoh: 8" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('mkLulusSem1', { min: { value: 0, message: 'Minimum 0' }, max: { value: 20, message: 'Maksimum 20' } })} />
            {errors.mkLulusSem1 && <p className="text-xs text-accent mt-1">{errors.mkLulusSem1.message}</p>}
          </div>
          <div>
            <label htmlFor="mkLulusSem2" className="block text-sm font-500 text-foreground mb-1">MK Lulus Sem 2 (jumlah MK)</label>
            <input id="mkLulusSem2" type="number" min="0" max="20" placeholder="Contoh: 8" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('mkLulusSem2', { min: { value: 0, message: 'Minimum 0' }, max: { value: 20, message: 'Maksimum 20' } })} />
            {errors.mkLulusSem2 && <p className="text-xs text-accent mt-1">{errors.mkLulusSem2.message}</p>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 mt-4">
          <div>
            <label htmlFor="evaluasiSem1" className="block text-sm font-500 text-foreground mb-1">Jumlah Evaluasi Sem 1</label>
            <input id="evaluasiSem1" type="number" min="0" placeholder="Jumlah mata kuliah dievaluasi" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('evaluasiSem1')} />
          </div>
          <div>
            <label htmlFor="evaluasiSem2" className="block text-sm font-500 text-foreground mb-1">Jumlah Evaluasi Sem 2</label>
            <input id="evaluasiSem2" type="number" min="0" placeholder="Jumlah mata kuliah dievaluasi" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('evaluasiSem2')} />
          </div>
          <div>
            <label htmlFor="tanpaEvaluasiSem1" className="block text-sm font-500 text-foreground mb-1">Tanpa Evaluasi Sem 1</label>
            <input id="tanpaEvaluasiSem1" type="number" min="0" placeholder="MK tanpa evaluasi" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('tanpaEvaluasiSem1')} />
          </div>
          <div>
            <label htmlFor="tanpaEvaluasiSem2" className="block text-sm font-500 text-foreground mb-1">Tanpa Evaluasi Sem 2</label>
            <input id="tanpaEvaluasiSem2" type="number" min="0" placeholder="MK tanpa evaluasi" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('tanpaEvaluasiSem2')} />
          </div>
        </div>
      </div>

      {/* Support */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="beasiswa" className="block text-sm font-600 text-foreground mb-1">Penerima Beasiswa</label>
          <select id="beasiswa" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('beasiswa')}>
            <option value="0">Tidak</option>
            <option value="1">Ya</option>
          </select>
        </div>
        <div>
          <label htmlFor="biayaKuliahTerkini" className="block text-sm font-600 text-foreground mb-1">Biaya Kuliah Terkini</label>
          <select id="biayaKuliahTerkini" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('biayaKuliahTerkini')}>
            <option value="1">Lunas</option>
            <option value="0">Belum Lunas</option>
          </select>
        </div>
        <div>
          <label htmlFor="dukunganAkademik" className="block text-sm font-600 text-foreground mb-1">Dukungan Akademik</label>
          <select id="dukunganAkademik" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('dukunganAkademik')}>
            <option value="1">Ada</option>
            <option value="0">Tidak Ada</option>
          </select>
        </div>
      </div>
    </div>
  );
}