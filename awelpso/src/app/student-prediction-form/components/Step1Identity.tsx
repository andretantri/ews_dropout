'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { UseFormReturn } from 'react-hook-form';
import Icon from '@/components/ui/AppIcon';
import { studentService, type StudentRow } from '@/lib/studentService';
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
  const { register, setValue, formState: { errors } } = form;
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [query, setQuery] = useState('');
  const [loadingStudents, setLoadingStudents] = useState(true);

  useEffect(() => {
    studentService.getAllStudents()
      .then(setStudents)
      .catch(() => {})
      .finally(() => setLoadingStudents(false));
  }, []);

  const filteredStudents = useMemo(() => {
    if (!query.trim()) return students;
    const q = query.toLowerCase();
    return students.filter(s =>
      s.nim.includes(q) || s.nama.toLowerCase().includes(q) || s.program_studi.toLowerCase().includes(q)
    );
  }, [students, query]);

  const handleSelectStudent = (id: string) => {
    setSelectedId(id);
    if (!id) return;
    const s = students.find(st => st.id === id);
    if (!s) return;
    setValue('nim', s.nim, { shouldValidate: true });
    setValue('nama', s.nama, { shouldValidate: true });
    setValue('programStudi', s.program_studi || prodiOptions[0], { shouldValidate: true });
    setValue('angkatan', s.angkatan || '2023', { shouldValidate: true });
    setValue('gender', s.gender === 'P' ? '0' : '1', { shouldValidate: true });
  };

  const resetSelection = () => {
    setSelectedId('');
    setValue('nim', '');
    setValue('nama', '');
  };

  const isLocked = !!selectedId;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-700 text-foreground mb-1">Identitas Mahasiswa</h2>
        <p className="text-sm text-muted-foreground">
          Pilih mahasiswa terdaftar dari daftar di bawah atau masukkan data mahasiswa baru secara manual
        </p>
      </div>

      {/* Selector Mahasiswa Terdaftar */}
      <div className="p-4 rounded-xl border border-primary/25 bg-primary/5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="text-sm font-600 text-foreground flex items-center gap-2">
            <Icon name="UsersIcon" size={16} className="text-primary" />
            Pilih Mahasiswa Terdaftar
          </label>
          {isLocked && (
            <button
              type="button"
              onClick={resetSelection}
              className="text-xs font-600 text-primary hover:underline"
            >
              Reset / Input Manual
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Cari NIM atau nama mahasiswa..."
            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <select
            value={selectedId}
            onChange={e => handleSelectStudent(e.target.value)}
            disabled={loadingStudents}
            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">
              {loadingStudents
                ? 'Memuat daftar mahasiswa...'
                : filteredStudents.length === 0
                  ? '— Tidak ada mahasiswa terdaftar —'
                  : `— Pilih dari ${filteredStudents.length} mahasiswa —`}
            </option>
            {filteredStudents.map(s => (
              <option key={s.id} value={s.id}>
                {s.nim} — {s.nama} ({s.program_studi})
              </option>
            ))}
          </select>
        </div>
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
            readOnly={isLocked}
            placeholder="Contoh: 2023310001"
            className={`w-full px-3 py-2.5 rounded-lg border bg-input text-foreground text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all ${errors.nim ? 'border-accent' : 'border-border'} ${isLocked ? 'opacity-75 cursor-not-allowed' : ''}`}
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
            readOnly={isLocked}
            placeholder="Nama lengkap mahasiswa"
            className={`w-full px-3 py-2.5 rounded-lg border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all ${errors.nama ? 'border-accent' : 'border-border'} ${isLocked ? 'opacity-75 cursor-not-allowed' : ''}`}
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
            tabIndex={isLocked ? -1 : undefined}
            className={`w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all ${isLocked ? 'pointer-events-none opacity-75' : ''}`}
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
            tabIndex={isLocked ? -1 : undefined}
            className={`w-full px-3 py-2.5 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-all ${isLocked ? 'pointer-events-none opacity-75' : ''}`}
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
