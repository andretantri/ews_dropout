'use client';

import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import type { PredictionFormValues } from './PredictionFormWizard';

interface Props {
  form: UseFormReturn<PredictionFormValues>;
}

const pendidikanOptions = [
  { value: '1', label: 'SD / Sederajat' },
  { value: '2', label: 'SMP / Sederajat' },
  { value: '3', label: 'SMA / SMK / Sederajat' },
  { value: '4', label: 'Diploma (D1–D3)' },
  { value: '5', label: 'Sarjana (S1)' },
  { value: '6', label: 'Pascasarjana (S2/S3)' },
];

const pekerjaanOptions = [
  { value: '1', label: 'Tidak Bekerja' },
  { value: '2', label: 'Petani / Nelayan' },
  { value: '3', label: 'Buruh / Pekerja Harian' },
  { value: '4', label: 'Karyawan Swasta' },
  { value: '5', label: 'Pegawai Negeri (PNS/TNI/Polri)' },
  { value: '6', label: 'Wiraswasta / Pengusaha' },
  { value: '7', label: 'Profesional (Dokter, Pengacara, dll)' },
];

export default function Step4SocialEconomic({ form }: Props) {
  const { register } = form;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-700 text-foreground mb-1">Faktor Sosial Ekonomi</h2>
        <p className="text-sm text-muted-foreground">Latar belakang keluarga dan kondisi ekonomi mahasiswa</p>
      </div>

      {/* Pendidikan Orang Tua */}
      <div>
        <h3 className="text-sm font-600 text-foreground mb-3 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[rgba(30,64,175,0.08)] flex items-center justify-center text-xs text-[#1e40af] font-700">1</span>
          Pendidikan Orang Tua
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pendidikanIbu" className="block text-sm font-500 text-foreground mb-1">Pendidikan Terakhir Ibu</label>
            <select id="pendidikanIbu" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('pendidikanIbu')}>
              {pendidikanOptions.map(o => (
                <option key={`pend-ibu-${o.value}`} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pendidikanAyah" className="block text-sm font-500 text-foreground mb-1">Pendidikan Terakhir Ayah</label>
            <select id="pendidikanAyah" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('pendidikanAyah')}>
              {pendidikanOptions.map(o => (
                <option key={`pend-ayah-${o.value}`} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Pekerjaan Orang Tua */}
      <div>
        <h3 className="text-sm font-600 text-foreground mb-3 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[rgba(30,64,175,0.08)] flex items-center justify-center text-xs text-[#1e40af] font-700">2</span>
          Pekerjaan Orang Tua
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pekerjaanIbu" className="block text-sm font-500 text-foreground mb-1">Pekerjaan Ibu</label>
            <select id="pekerjaanIbu" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('pekerjaanIbu')}>
              {pekerjaanOptions.map(o => (
                <option key={`pek-ibu-${o.value}`} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pekerjaanAyah" className="block text-sm font-500 text-foreground mb-1">Pekerjaan Ayah</label>
            <select id="pekerjaanAyah" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('pekerjaanAyah')}>
              {pekerjaanOptions.map(o => (
                <option key={`pek-ayah-${o.value}`} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Kondisi Ekonomi */}
      <div>
        <h3 className="text-sm font-600 text-foreground mb-3 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-[rgba(30,64,175,0.08)] flex items-center justify-center text-xs text-[#1e40af] font-700">3</span>
          Kondisi Ekonomi & Stabilitas
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="debitur" className="block text-sm font-500 text-foreground mb-1">Status Debitur / Utang</label>
            <p className="text-xs text-muted-foreground mb-1.5">Apakah mahasiswa/keluarga memiliki tanggungan utang signifikan</p>
            <select id="debitur" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('debitur')}>
              <option value="0">Tidak</option>
              <option value="1">Ya</option>
            </select>
          </div>
          <div>
            <label htmlFor="stabilitas" className="block text-sm font-500 text-foreground mb-1">Stabilitas Tempat Tinggal</label>
            <p className="text-xs text-muted-foreground mb-1.5">Kondisi hunian mahasiswa saat kuliah</p>
            <select id="stabilitas" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('stabilitas')}>
              <option value="1">Stabil (Rumah sendiri/orang tua)</option>
              <option value="2">Kost / Kontrakan</option>
              <option value="3">Tidak Tetap</option>
            </select>
          </div>
          <div>
            <label htmlFor="pengangguran" className="block text-sm font-500 text-foreground mb-1">Tingkat Pengangguran Regional (%)</label>
            <p className="text-xs text-muted-foreground mb-1.5">Data makroekonomi wilayah asal mahasiswa</p>
            <input id="pengangguran" type="number" step="0.1" min="0" max="30" placeholder="Contoh: 5.2" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('pengangguran')} />
          </div>
          <div>
            <label htmlFor="inflasi" className="block text-sm font-500 text-foreground mb-1">Tingkat Inflasi (%)</label>
            <p className="text-xs text-muted-foreground mb-1.5">Inflasi tahunan periode studi aktif</p>
            <input id="inflasi" type="number" step="0.1" min="0" max="50" placeholder="Contoh: 3.5" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('inflasi')} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="gdp" className="block text-sm font-500 text-foreground mb-1">GDP Per Kapita Wilayah (Juta Rp)</label>
            <p className="text-xs text-muted-foreground mb-1.5">Produk domestik bruto per kapita wilayah asal mahasiswa</p>
            <input id="gdp" type="number" step="0.01" min="0" placeholder="Contoh: 45.5" className="w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm font-tabular placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all" {...register('gdp')} />
          </div>
        </div>
      </div>
    </div>
  );
}