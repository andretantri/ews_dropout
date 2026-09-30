'use client';

import React from 'react';
import { useFormContext } from 'react-hook-form';
import type { PredictionFormValues } from './PredictionFormWizard';
import Icon from '@/components/ui/AppIcon';

interface Props {
  form: ReturnType<typeof useFormContext<PredictionFormValues>>;
}

export default function StepReview({ form }: Props) {
  const values = form.getValues();

  const sections = [
    {
      id: 'review-identity',
      title: 'Identitas Mahasiswa',
      icon: 'IdentificationIcon',
      fields: [
        { label: 'NIM', value: values.nim || '—' },
        { label: 'Nama', value: values.nama || '—' },
        { label: 'Program Studi', value: values.programStudi || '—' },
        { label: 'Angkatan', value: values.angkatan || '—' },
      ],
    },
    {
      id: 'review-academic',
      title: 'Faktor Akademik',
      icon: 'AcademicCapIcon',
      fields: [
        { label: 'IP Semester 1', value: values.ipSem1 || '—' },
        { label: 'IP Semester 2', value: values.ipSem2 || '—' },
        { label: 'SKS Terdaftar Sem 1', value: values.sksSem1 || '—' },
        { label: 'SKS Terdaftar Sem 2', value: values.sksSem2 || '—' },
        { label: 'MK Lulus Sem 1', value: values.mkLulusSem1 || '—' },
        { label: 'MK Lulus Sem 2', value: values.mkLulusSem2 || '—' },
        { label: 'Beasiswa', value: values.beasiswa === '1' ? 'Ya' : 'Tidak' },
        { label: 'Biaya Kuliah Terkini', value: values.biayaKuliahTerkini === '1' ? 'Lunas' : 'Belum Lunas' },
      ],
    },
    {
      id: 'review-demo',
      title: 'Faktor Demografi',
      icon: 'UserIcon',
      fields: [
        { label: 'Gender', value: values.gender === '1' ? 'Laki-laki' : 'Perempuan' },
        { label: 'Usia saat Daftar', value: values.usia ? `${values.usia} tahun` : '—' },
        { label: 'Status Perkawinan', value: ['', 'Belum Menikah', 'Menikah', 'Janda/Duda', 'Cerai'][Number(values.statusPerkawinan)] || '—' },
        { label: 'Kewarganegaraan', value: values.kewarganegaraan === '1' ? 'WNI' : 'WNA' },
        { label: 'Kehadiran', value: values.kehadiranSiangMalam === '1' ? 'Siang (Reguler)' : 'Malam (Karyawan)' },
      ],
    },
    {
      id: 'review-soceco',
      title: 'Faktor Sosial Ekonomi',
      icon: 'BuildingOfficeIcon',
      fields: [
        { label: 'Debitur', value: values.debitur === '1' ? 'Ya' : 'Tidak' },
        { label: 'Stabilitas Hunian', value: ['', 'Stabil', 'Kost/Kontrakan', 'Tidak Tetap'][Number(values.stabilitas)] || '—' },
        { label: 'Pengangguran Regional', value: values.pengangguran ? `${values.pengangguran}%` : '—' },
        { label: 'Inflasi', value: values.inflasi ? `${values.inflasi}%` : '—' },
      ],
    },
    {
      id: 'review-psych',
      title: 'Faktor Psikologis',
      icon: 'HeartIcon',
      fields: [
        { label: 'Motivasi Belajar', value: `${values.motivasiBelajar || '—'} / 5` },
        { label: 'Stres Akademik', value: `${values.stresAkademik || '—'} / 5` },
        { label: 'Niat Berhenti', value: ['', 'Tidak Pernah', 'Pernah Sesekali', 'Sering'][Number(values.niatBerhenti)] || '—' },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-700 text-foreground mb-1">Tinjauan Data</h2>
        <p className="text-sm text-muted-foreground">Periksa kembali data sebelum mengirim ke model AWEL-PSO</p>
      </div>

      <div className="p-3 rounded-lg bg-[rgba(30,64,175,0.05)] border border-[rgba(30,64,175,0.2)]">
        <p className="text-xs text-[#1e40af] font-600 flex items-center gap-2">
          <Icon name="InformationCircleIcon" size={14} className="text-primary" />
          Data akan dikirim ke FastAPI AWEL-PSO untuk diproses. Pastikan semua informasi akurat.
        </p>
      </div>

      <div className="space-y-4">
        {sections.map((section) => (
          <div key={section.id} className="rounded-xl border border-border overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 bg-muted/30 border-b border-border">
              <Icon name={section.icon as Parameters<typeof Icon>[0]['name']} size={16} className="text-primary" />
              <h3 className="text-sm font-600 text-foreground">{section.title}</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-0">
              {section.fields.map((field, idx) => (
                <div
                  key={`${section.id}-field-${idx}`}
                  className="px-4 py-3 border-b border-r border-border last:border-r-0"
                >
                  <p className="text-xs text-muted-foreground mb-0.5">{field.label}</p>
                  <p className="text-sm font-600 text-foreground">{field.value}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-xl border border-risk-high bg-risk-high">
        <div className="flex items-start gap-3">
          <Icon name="ExclamationTriangleIcon" size={18} className="text-risk-high flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-600 text-risk-high">Konfirmasi Pengiriman Data</p>
            <p className="text-xs text-muted-foreground mt-1">
              Dengan menekan tombol &quot;Prediksi Risiko Dropout&quot;, data mahasiswa akan dikirim ke model AWEL-PSO melalui FastAPI. Hasil prediksi bersifat pendukung keputusan dan bukan diagnosis final.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}