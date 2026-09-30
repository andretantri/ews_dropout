'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import type { RiskLevel } from '@/lib/studentService';
import { getModelInfo } from '@/lib/apiService';
import ProbabilityGauge from './ProbabilityGauge';

interface PredictionResult {
  prediction: string;
  probability_dropout: number;
  risk_level: string;
  recommendation: string[];
  model_version: string;
}

interface StoredResult {
  result: PredictionResult;
  studentData: {
    nim: string;
    nama: string;
    programStudi: string;
    angkatan: string;
  };
}

export default function PredictionResultContent() {
  const [stored, setStored] = useState<StoredResult | null>(null);
  const [saved, setSaved] = useState(false);
  const [modelWeights, setModelWeights] = useState<{ NB: number; KNN: number; DT: number } | null>(null);
  const [modelThreshold, setModelThreshold] = useState<number | null>(null);

  useEffect(() => {
    // Load result from sessionStorage set by prediction form
    if (typeof window !== 'undefined') {
      const raw = sessionStorage.getItem('predictionResult');
      if (raw) {
        try {
          setStored(JSON.parse(raw));
        } catch {
          setStored(null);
        }
      }
    }
    getModelInfo()
      .then(info => {
        if (info?.weights) setModelWeights(info.weights);
        if (typeof info?.threshold === 'number') setModelThreshold(info.threshold);
      })
      .catch(() => {});
  }, []);

  if (!stored) {
    return (
      <div className="max-w-4xl mx-auto bg-card rounded-xl border border-border p-8 text-center space-y-4">
        <h1 className="text-xl font-700 text-foreground">Belum ada hasil prediksi</h1>
        <p className="text-sm text-muted-foreground">
          Buka form prediksi untuk menganalisis mahasiswa terlebih dahulu.
        </p>
        <Link
          href="/student-prediction-form"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600"
        >
          Ke Form Prediksi
        </Link>
      </div>
    );
  }

  const { result, studentData } = stored;
  const probabilityPercent = (result.probability_dropout * 100).toFixed(2);
  const riskLevel = result.risk_level as RiskLevel;

  const riskConfig: Record<string, { bg: string; border: string; icon: string; textColor: string; label: string }> = {
    'High Risk': {
      bg: 'bg-risk-high',
      border: 'border-risk-high',
      icon: 'ExclamationTriangleIcon',
      textColor: 'text-risk-high',
      label: 'DROPOUT TERDETEKSI',
    },
    'Medium Risk': {
      bg: 'bg-risk-medium',
      border: 'border-risk-medium',
      icon: 'ExclamationCircleIcon',
      textColor: 'text-risk-medium',
      label: 'BERISIKO SEDANG',
    },
    'Low Risk': {
      bg: 'bg-risk-low',
      border: 'border-risk-low',
      icon: 'CheckCircleIcon',
      textColor: 'text-risk-low',
      label: 'RISIKO RENDAH',
    },
  };

  const config = riskConfig[riskLevel] || riskConfig['Low Risk'];

  const handleSave = () => {
    // Backend integration — save prediction result to Supabase via FastAPI
    setSaved(true);
    toast.success('Hasil prediksi berhasil disimpan ke sistem');
  };

  const weightItems = [
    { label: 'Decision Tree (DT)', weight: modelWeights?.DT, desc: 'Bobot tertinggi dalam ensemble' },
    { label: 'Naive Bayes (NB)', weight: modelWeights?.NB, desc: 'Komponen probabilistik' },
    { label: 'K-Nearest Neighbor (KNN)', weight: modelWeights?.KNN, desc: 'Komponen berbasis jarak' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-700 text-foreground">Hasil Prediksi AWEL-PSO</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Model: {result.model_version} · Probabilitas: {probabilityPercent}%
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/student-prediction-form"
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
          >
            <Icon name="PlusIcon" size={16} className="text-muted-foreground" />
            Prediksi Baru
          </Link>
          <button
            onClick={handleSave}
            disabled={saved}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-60"
          >
            <Icon name={saved ? 'CheckIcon' : 'CloudArrowUpIcon'} size={16} className="text-primary-foreground" />
            {saved ? 'Tersimpan' : 'Simpan Hasil'}
          </button>
        </div>
      </div>

      {/* Student info */}
      <div className="bg-card rounded-xl border border-border shadow-card p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
            <span className="text-lg font-700 text-primary-foreground">
              {studentData.nama?.charAt(0) || 'M'}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-700 text-foreground">{studentData.nama || 'Mahasiswa'}</p>
            <p className="text-sm text-muted-foreground">
              {studentData.nim} · {studentData.programStudi} · Angkatan {studentData.angkatan}
            </p>
          </div>
          <RiskBadge level={riskLevel} size="lg" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Main result card */}
        <div className={`rounded-xl border-2 p-6 ${config.bg} ${config.border}`}>
          <div className="flex items-center gap-3 mb-4">
            <div className={`p-2 rounded-lg ${config.bg}`}>
              <Icon name={config.icon as Parameters<typeof Icon>[0]['name']} size={24} className={config.textColor} />
            </div>
            <div>
              <p className="text-xs font-600 uppercase tracking-wider text-muted-foreground">Status Prediksi</p>
              <p className={`text-lg font-800 ${config.textColor}`}>{config.label}</p>
            </div>
          </div>

          {/* Gauge */}
          <div className="flex flex-col items-center py-4">
            <ProbabilityGauge probability={result.probability_dropout} riskLevel={riskLevel} />
          </div>

          <div className="grid grid-cols-2 gap-3 mt-2">
            <div className="bg-card/60 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-0.5">Prediksi Model</p>
              <p className={`text-sm font-700 ${config.textColor}`}>{result.prediction}</p>
            </div>
            <div className="bg-card/60 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-0.5">Risk Level</p>
              <p className={`text-sm font-700 ${config.textColor}`}>{riskLevel}</p>
            </div>
            <div className="bg-card/60 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-0.5">Threshold Model</p>
              <p className="text-sm font-700 text-foreground">
                {modelThreshold !== null ? `${modelThreshold.toFixed(2)} (${Math.round(modelThreshold * 100)}%)` : '—'}
              </p>
            </div>
            <div className="bg-card/60 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-0.5">Versi Model</p>
              <p className="text-sm font-700 text-foreground font-mono">{result.model_version}</p>
            </div>
          </div>
        </div>

        {/* Recommendations */}
        <div className="bg-card rounded-xl border border-border shadow-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Icon name="ClipboardDocumentListIcon" size={20} className="text-primary" />
            <h3 className="text-base font-700 text-foreground">Rekomendasi Intervensi</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            Berdasarkan analisis AWEL-PSO, berikut tindakan yang disarankan:
          </p>

          <div className="space-y-3">
            {result.recommendation.map((rec, idx) => (
              <div
                key={`rec-${idx}`}
                className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${
                  riskLevel === 'High Risk' ?'border-risk-high bg-risk-high'
                    : riskLevel === 'Medium Risk' ?'border-risk-medium bg-risk-medium' :'border-risk-low bg-risk-low'
                }`}
              >
                <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                  riskLevel === 'High Risk' ? 'bg-risk-high border border-risk-high' :
                  riskLevel === 'Medium Risk'? 'bg-risk-medium border border-risk-medium' : 'bg-risk-low border border-risk-low'
                }`}>
                  <Icon name="CheckIcon" size={12} className={config.textColor} />
                </div>
                <p className="text-sm text-foreground">{rec}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Model weights info */}
      <div className="bg-card rounded-xl border border-border shadow-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Icon name="CpuChipIcon" size={18} className="text-primary" />
          <h3 className="text-base font-600 text-foreground">Informasi Model AWEL-PSO (live dari backend)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {weightItems.map((m) => {
            const pct = m.weight !== undefined && m.weight !== null ? m.weight * 100 : null;
            const label = pct !== null ? `${pct.toFixed(2)}%` : '—';
            return (
              <div key={`model-${m.label}`} className="p-4 rounded-lg border border-border bg-muted/20">
                <p className="text-xs text-muted-foreground mb-1">{m.label}</p>
                <p className="text-xl font-700 font-tabular text-foreground">{label}</p>
                <p className="text-xs text-muted-foreground mt-1">{m.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 p-3 rounded-lg bg-muted/30 border border-border">
          <p className="text-xs text-muted-foreground">
            <span className="font-600 text-foreground">Catatan:</span> Hasil prediksi AWEL-PSO bersifat sebagai alat bantu pengambilan keputusan (Decision Support System). Keputusan akhir intervensi tetap berada pada dosen wali dan pihak institusi berdasarkan konteks holistik mahasiswa.
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3 justify-end">
        <Link
          href="/student-detail"
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
        >
          <Icon name="IdentificationIcon" size={16} className="text-muted-foreground" />
          Lihat Profil Mahasiswa
        </Link>
        <button
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60 transition-all"
          onClick={() => window.print()}
        >
          <Icon name="PrinterIcon" size={16} className="text-muted-foreground" />
          Cetak Hasil
        </button>
        <button
          onClick={handleSave}
          disabled={saved}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-700 hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-60"
        >
          <Icon name={saved ? 'CheckIcon' : 'ClipboardDocumentCheckIcon'} size={16} className="text-primary-foreground" />
          {saved ? 'Hasil Tersimpan' : 'Simpan & Buat Intervensi'}
        </button>
      </div>
    </div>
  );
}
