'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/AppIcon';
import RiskBadge from '@/components/ui/RiskBadge';
import { getModelInfo } from '@/lib/apiService';
import { studentService, type RiskLevel } from '@/lib/studentService';

interface ActivityItem {
  id: string;
  type: 'prediction' | 'intervention';
  student: string;
  nim: string;
  result: string;
  time: string;
  date: string;
}

export default function RecentActivity() {
  const [items, setItems] = useState<ActivityItem[] | null>(null);
  const [highNoIntervention, setHighNoIntervention] = useState<number | null>(null);
  const [modelLine, setModelLine] = useState<string>('Memuat status model…');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ rows }, students, modelInfo] = await Promise.all([
          studentService.getPredictionHistory(1, 5),
          studentService.getAllStudents(),
          getModelInfo().catch(() => null),
        ]);
        if (cancelled) return;
        setItems(
          rows.slice(0, 5).map((r: any) => ({
            id: r.id,
            type: 'prediction' as const,
            student: r.student_nama || '-',
            nim: r.student_nim || '-',
            result: r.risk_level,
            time: '',
            date: r.tanggal || '',
          }))
        );
        const high = students.filter(
          s => s.risk_level === 'High Risk' && s.intervention_status === 'Belum Dilakukan'
        ).length;
        setHighNoIntervention(high);
        if (modelInfo?.version) {
          const w = modelInfo.weights || {};
          setModelLine(
            `${modelInfo.version} · DT: ${(((w.DT || 0) * 100).toFixed(1))}% · NB: ${(((w.NB || 0) * 100).toFixed(1))}% · KNN: ${(((w.KNN || 0) * 100).toFixed(1))}%`
          );
        } else {
          setModelLine('Model belum tersedia — jalankan training');
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Gagal memuat aktivitas');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 2xl:grid-cols-3 gap-6">
      {/* Activity feed */}
      <div className="xl:col-span-2 bg-card rounded-xl border border-border shadow-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-600 text-foreground">Aktivitas Terbaru</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Prediksi dan intervensi hari ini</p>
          </div>
          <Link
            href="/student-management"
            className="text-xs font-600 text-primary hover:underline flex items-center gap-1"
          >
            Lihat semua
            <Icon name="ArrowRightIcon" size={12} className="text-primary" />
          </Link>
        </div>

        <div className="space-y-3">
          {error && <p className="text-xs text-muted-foreground">Gagal memuat: {error}</p>}
          {!error && items === null && <p className="text-xs text-muted-foreground">Memuat…</p>}
          {!error && items !== null && items.length === 0 && (
            <p className="text-xs text-muted-foreground">Belum ada aktivitas prediksi.</p>
          )}
          {(items || []).map((item) => (
            <div
              key={`activity-${item.id}`}
              className="flex items-center gap-4 p-3 rounded-lg hover:bg-muted/40 transition-colors"
            >
              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-primary/10">
                <Icon name="ChartBarIcon" size={16} className="text-primary" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-600 text-foreground truncate">{item.student}</span>
                  <span className="text-xs text-muted-foreground font-mono">{item.nim}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <RiskBadge level={item.result as RiskLevel} size="sm" />
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <p className="text-xs font-600 text-foreground">{item.time}</p>
                <p className="text-xs text-muted-foreground">{item.date}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick actions */}
      <div className="bg-card rounded-xl border border-border shadow-card p-5">
        <h3 className="text-base font-600 text-foreground mb-4">Aksi Cepat</h3>

        <div className="space-y-3">
          <Link
            href="/student-prediction-form"
            className="flex items-center gap-3 p-3 rounded-lg border border-primary/20 bg-primary/5 hover:bg-primary/10 transition-all group"
          >
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
              <Icon name="PlusIcon" size={18} className="text-primary-foreground" />
            </div>
            <div>
              <p className="text-sm font-600 text-foreground">Prediksi Baru</p>
              <p className="text-xs text-muted-foreground">Input data mahasiswa</p>
            </div>
            <Icon name="ChevronRightIcon" size={14} className="text-muted-foreground ml-auto group-hover:text-primary transition-colors" />
          </Link>

          <Link
            href="/student-management"
            className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary/30 hover:bg-muted/40 transition-all group"
          >
            <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
              <Icon name="UsersIcon" size={18} className="text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-600 text-foreground">Data Mahasiswa</p>
              <p className="text-xs text-muted-foreground">Kelola & pantau semua mahasiswa</p>
            </div>
            <Icon name="ChevronRightIcon" size={14} className="text-muted-foreground ml-auto group-hover:text-primary transition-colors" />
          </Link>

          <div className="p-3 rounded-lg border border-risk-high bg-risk-high">
            <div className="flex items-center gap-2 mb-2">
              <Icon name="ExclamationTriangleIcon" size={16} className="text-risk-high" />
              <p className="text-sm font-600 text-risk-high">Perhatian Segera</p>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              <span className="font-600 text-foreground">
                {highNoIntervention === null ? '—' : `${highNoIntervention} mahasiswa`}
              </span>{' '}
              High Risk belum mendapat intervensi
            </p>
            <Link
              href="/student-management"
              className="text-xs font-600 text-primary hover:underline flex items-center gap-1"
            >
              Tinjau sekarang
              <Icon name="ArrowRightIcon" size={12} className="text-primary" />
            </Link>
          </div>

          <div className="p-3 rounded-lg border border-border bg-muted/20">
            <p className="text-xs font-600 text-muted-foreground mb-1">Status Model AWEL-PSO</p>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-risk-low animate-pulse" style={{ backgroundColor: 'var(--risk-low)' }} />
              <span className="text-sm font-600 text-foreground">Online & Siap</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{modelLine}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
