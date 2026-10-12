'use client';

import React from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import type { RiskLevel } from '@/lib/studentService';
import ProbabilityGauge from '@/app/prediction-result/components/ProbabilityGauge';

interface Props {
  studentNama: string;
  studentNim: string;
  programStudi?: string;
  angkatan?: string;
  probability01: number; // 0..1
  riskLevel: RiskLevel;
  prediction: string;
  modelVersion: string;
  processedAt: string;
  recommendations: string[];
  weights?: { NB: number; KNN: number; DT: number } | null;
  threshold?: number | null;
  studentId?: string;
  onPrint?: () => void;
  onClose?: () => void;
}

const RISK_CONFIG: Record<string, { icon: string; textColor: string; label: string }> = {
  'High Risk': { icon: 'ExclamationTriangleIcon', textColor: 'text-risk-high', label: 'DROPOUT TERDETEKSI' },
  'Medium Risk': { icon: 'ExclamationCircleIcon', textColor: 'text-risk-medium', label: 'BERISIKO SEDANG' },
  'Low Risk': { icon: 'CheckCircleIcon', textColor: 'text-risk-low', label: 'RISIKO RENDAH' },
};

function riskBg(level: string) {
  if (level === 'High Risk') return 'bg-risk-high border-risk-high';
  if (level === 'Medium Risk') return 'bg-risk-medium border-risk-medium';
  return 'bg-risk-low border-risk-low';
}

function riskText(level: string) {
  if (level === 'High Risk') return 'text-risk-high';
  if (level === 'Medium Risk') return 'text-risk-medium';
  return 'text-risk-low';
}

export default function PredictionDetailView({
  studentNama,
  studentNim,
  programStudi,
  angkatan,
  probability01,
  riskLevel,
  prediction,
  modelVersion,
  processedAt,
  recommendations,
  weights,
  threshold,
  studentId,
  onPrint,
  onClose,
}: Props) {
  const config = RISK_CONFIG[riskLevel] || RISK_CONFIG['Low Risk'];
  const percent1 = (probability01 * 100).toFixed(1);
  const weightItems = [
    { label: 'Decision Tree (DT)', value: weights?.DT, desc: 'Bobot tertinggi dalam ensemble' },
    { label: 'Naive Bayes (NB)', value: weights?.NB, desc: 'Komponen probabilistik' },
    { label: 'K-Nearest Neighbor (KNN)', value: weights?.KNN, desc: 'Komponen berbasis jarak' },
  ];

  return (
    <div className="space-y-5">
      {/* Header — sesuai desain */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-700 text-foreground">Hasil Prediksi AWEL-PSO</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Model: {modelVersion} · Diproses: {processedAt}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/student-prediction-form"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-card text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
          >
            <Icon name="PlusIcon" size={15} className="text-muted-foreground" />
            Prediksi Baru
          </Link>
          {onClose ? (
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 transition-all active:scale-95"
            >
              <Icon name="CheckIcon" size={15} className="text-primary-foreground" />
              Tutup
            </button>
          ) : (
            <span className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600">
              Simpan Hasil
            </span>
          )}
        </div>
      </div>

      {/* Student info */}
      <div className="bg-card rounded-xl border border-border shadow-card p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
            <span className="text-base font-700 text-primary-foreground">
              {(studentNama || 'M').charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-700 text-foreground leading-tight">{studentNama || '—'}</p>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              {studentNim || '—'} · {programStudi || '—'} · Angkatan {angkatan || '—'}
            </p>
          </div>
          <RiskBadge level={riskLevel} size="md" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Status prediksi */}
        <div className={`rounded-xl border p-6 ${riskBg(riskLevel)}`}>
          <div className="flex items-center gap-2.5 mb-2">
            <Icon name={config.icon as Parameters<typeof Icon>[0]['name']} size={22} className={config.textColor} />
            <div>
              <p className="text-[11px] font-600 uppercase tracking-wider text-muted-foreground">Status Prediksi</p>
              <p className={`text-[17px] font-800 leading-tight ${config.textColor}`}>{config.label}</p>
            </div>
          </div>

          <div className="flex flex-col items-center py-3">
            <ProbabilityGauge probability={probability01} riskLevel={riskLevel} />
          </div>

          <div className="grid grid-cols-2 gap-3 mt-2">
            <div className="bg-card/80 rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground mb-0.5">Prediksi Model</p>
              <p className={`text-sm font-700 ${riskText(riskLevel)}`}>{prediction}</p>
            </div>
            <div className="bg-card/80 rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground mb-0.5">Risk Level</p>
              <p className={`text-sm font-700 ${riskText(riskLevel)}`}>{riskLevel}</p>
            </div>
            <div className="bg-card/80 rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground mb-0.5">Threshold Model</p>
              <p className="text-sm font-700 text-foreground">
                {threshold !== null && threshold !== undefined
                  ? `${Number(threshold).toFixed(2)} (${Math.round(Number(threshold) * (Number(threshold) <= 1 ? 100 : 1))}%)`
                  : '0.50 (50%)'}
              </p>
            </div>
            <div className="bg-card/80 rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground mb-0.5">Versi Model</p>
              <p className="text-sm font-700 text-foreground font-mono">{modelVersion}</p>
            </div>
          </div>
        </div>

        {/* Rekomendasi */}
        <div className="bg-card rounded-xl border border-border shadow-card p-6">
          <div className="flex items-center gap-2 mb-1.5">
            <Icon name="ClipboardDocumentListIcon" size={18} className="text-primary" />
            <h3 className="text-[15px] font-700 text-foreground">Rekomendasi Intervensi</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Berdasarkan analisis AWEL-PSO, berikut tindakan yang disarankan:
          </p>
          <div className="space-y-2.5">
            {recommendations.length === 0 ? (
              <p className="text-xs text-muted-foreground">Tidak ada rekomendasi untuk level risiko ini.</p>
            ) : (
              recommendations.map((rec, idx) => (
                <div
                  key={`rec-${idx}`}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border ${riskBg(riskLevel)}`}
                >
                  <span className="w-5 h-5 rounded-full bg-card border border-border flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon name="CheckIcon" size={11} className={riskText(riskLevel)} />
                  </span>
                  <p className="text-[13px] leading-relaxed text-foreground">{rec}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Informasi model */}
      <div className="bg-card rounded-xl border border-border shadow-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Icon name="CpuChipIcon" size={17} className="text-primary" />
          <h3 className="text-[15px] font-700 text-foreground">Informasi Model AWEL-PSO</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {weightItems.map(m => {
            const pct = m.value !== undefined && m.value !== null ? m.value * 100 : null;
            return (
              <div key={`mw-${m.label}`} className="p-4 rounded-lg border border-border bg-muted/20">
                <p className="text-xs text-muted-foreground mb-1">{m.label}</p>
                <p className="text-xl font-700 font-tabular text-foreground">
                  {pct !== null ? `${pct.toFixed(2)}%` : '—'}
                </p>
                <p className="text-xs text-muted-foreground mt-1">{m.desc}</p>
              </div>
            );
          })}
        </div>
        <div className="mt-4 p-3 rounded-lg bg-muted/30 border border-border">
          <p className="text-xs leading-relaxed text-muted-foreground">
            <span className="font-600 text-foreground">Catatan:</span> Hasil prediksi AWEL-PSO bersifat sebagai alat
            bantu pengambilan keputusan (Decision Support System). Keputusan akhir intervensi tetap berada pada dosen
            wali dan pihak institusi berdasarkan konteks holistik mahasiswa.
          </p>
        </div>
      </div>

      {/* Footer actions */}
      <div className="flex flex-wrap gap-2.5 justify-end">
        {studentId && (
          <Link
            href={`/student-detail?id=${studentId}`}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-card text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
          >
            <Icon name="IdentificationIcon" size={15} className="text-muted-foreground" />
            Lihat Profil Mahasiswa
          </Link>
        )}
        <button
          onClick={onPrint || (() => window.print())}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-card text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
        >
          <Icon name="PrinterIcon" size={15} className="text-muted-foreground" />
          Cetak Hasil
        </button>
        {studentId && (
          <Link
            href={`/student-detail?id=${studentId}&tab=intervensi`}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-700 hover:bg-primary/90 transition-all active:scale-95"
          >
            <Icon name="ClipboardDocumentCheckIcon" size={15} className="text-primary-foreground" />
            Simpan & Buat Intervensi
          </Link>
        )}
      </div>

      {/* Probabilitas ringkas untuk arsip */}
      <p className="text-center text-[11px] text-muted-foreground">
        Probabilitas dropout {percent1}% · {prediction} · {riskLevel}
      </p>
    </div>
  );
}
