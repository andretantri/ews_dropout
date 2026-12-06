'use client';

import React, { useEffect, useState } from 'react';
import Icon from '@/components/ui/AppIcon';
import { studentService, type DashboardStats } from '@/lib/studentService';
import { getModelInfo, getModelMetrics } from '@/lib/apiService';

export default function DashboardStats() {
  const [stats, setStats] = useState<DashboardStats>({
    totalMahasiswa: 0,
    highRisk: 0,
    mediumRisk: 0,
    lowRisk: 0,
  });
  const [datasetTotal, setDatasetTotal] = useState<number>(0);
  const [modelAcc, setModelAcc] = useState<string | null>(null);
  const [modelVersion, setModelVersion] = useState<string | null>(null);
  const [interventionRate, setInterventionRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      studentService.getDashboardStats(),
      studentService.getDatasetCount(),
      studentService.getAllStudents().catch(() => []),
      getModelInfo()
        .then(async (info) => {
          if (info?.metrics?.accuracy !== undefined) return info;
          if (info?.version) return await getModelMetrics(info.version);
          return null;
        })
        .catch(() => null),
    ])
      .then(([s, count, students, metrics]) => {
        setStats(s);
        setDatasetTotal(count);
        if (students.length > 0) {
          const withAction = students.filter(st => st.intervention_status !== 'Belum Dilakukan').length;
          setInterventionRate(Math.round((withAction / students.length) * 100));
        }
        if (metrics?.metrics?.accuracy !== undefined && metrics?.metrics?.accuracy !== null) {
          setModelAcc((Number(metrics.metrics.accuracy) * 100).toFixed(2) + '%');
          setModelVersion(metrics.version || null);
        }
      })
      .catch(err => console.log('DashboardStats fetch error:', err?.message))
      .finally(() => setLoading(false));
  }, []);

  const displayTotal = datasetTotal > 0 ? datasetTotal : stats.totalMahasiswa;
  const dropoutCount = stats.highRisk;
  const graduateCount = stats.lowRisk;
  const dropoutRate = displayTotal > 0 ? ((dropoutCount / displayTotal) * 100).toFixed(1) : '0.0';

  const cards = [
    {
      id: 'stat-total',
      label: 'Total Mahasiswa',
      value: loading ? '—' : displayTotal.toLocaleString('id-ID'),
      subtext: datasetTotal > 0 ? 'Dataset terimport' : 'Aktif terpantau semester ini',
      icon: 'UsersIcon',
      iconBg: 'bg-primary/10',
      iconColor: 'text-primary',
      trend: datasetTotal > 0 ? `${datasetTotal.toLocaleString('id-ID')} total records` : '—',
      trendUp: true,
      cardBg: 'bg-card',
    },
    {
      id: 'stat-high',
      label: 'Dropout',
      value: loading ? '—' : dropoutCount.toLocaleString('id-ID'),
      subtext: `${dropoutRate}% dari total mahasiswa`,
      icon: 'ExclamationTriangleIcon',
      iconBg: 'bg-risk-high',
      iconColor: 'text-risk-high',
      trend: datasetTotal > 0 ? 'Berdasarkan dataset' : '—',
      trendUp: false,
      cardBg: 'bg-risk-high border-risk-high',
    },
    {
      id: 'stat-medium',
      label: 'Medium Risk',
      value: loading ? '—' : String(stats.mediumRisk),
      subtext: 'Perlu pemantauan aktif',
      icon: 'ExclamationCircleIcon',
      iconBg: 'bg-risk-medium',
      iconColor: 'text-risk-medium',
      trend: '—',
      trendUp: true,
      cardBg: 'bg-risk-medium border-risk-medium',
    },
    {
      id: 'stat-low',
      label: 'Graduate',
      value: loading ? '—' : graduateCount.toLocaleString('id-ID'),
      subtext: 'Status lulus/tidak dropout',
      icon: 'CheckCircleIcon',
      iconBg: 'bg-risk-low',
      iconColor: 'text-risk-low',
      trend: datasetTotal > 0 ? 'Berdasarkan dataset' : '—',
      trendUp: true,
      cardBg: 'bg-risk-low border-risk-low',
    },
    {
      id: 'stat-intervention',
      label: 'Tingkat Intervensi',
      value: interventionRate !== null ? `${interventionRate}%` : '—',
      subtext: interventionRate !== null ? 'Mahasiswa dengan tindak lanjut aktif' : 'Belum ada data mahasiswa',
      icon: 'ClipboardDocumentCheckIcon',
      iconBg: 'bg-primary/10',
      iconColor: 'text-primary',
      trend: '—',
      trendUp: true,
      cardBg: 'bg-card',
    },
    {
      id: 'stat-model',
      label: 'Akurasi Model',
      value: modelAcc || (loading ? '—' : '—'),
      subtext: `${modelVersion || '—'}${modelAcc ? ' · live dari backend' : ' · backend belum terjangkau'}`,
      icon: 'CpuChipIcon',
      iconBg: 'bg-primary/10',
      iconColor: 'text-primary',
      trend: modelAcc ? 'Model aktif & terverifikasi' : 'Jalankan training / cek backend',
      trendUp: true,
      cardBg: 'bg-card',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-6 gap-4">
      {cards.map((card) => (
        <div
          key={card.id}
          className={`rounded-xl border p-5 shadow-card hover:shadow-card-hover transition-all duration-200 ${card.cardBg}`}
        >
          <div className="flex items-start justify-between mb-3">
            <div className={`p-2 rounded-lg ${card.iconBg}`}>
              <Icon name={card.icon as Parameters<typeof Icon>[0]['name']} size={18} className={card.iconColor} />
            </div>
            <span className={`text-xs font-500 flex items-center gap-1 ${card.trendUp ? 'text-risk-low' : 'text-risk-high'}`}>
              <Icon name={card.trendUp ? 'ArrowTrendingUpIcon' : 'ArrowTrendingDownIcon'} size={12} />
            </span>
          </div>

          <p className="text-xs font-600 uppercase tracking-wider text-muted-foreground mb-1">{card.label}</p>
          <p className={`text-metric font-tabular text-foreground leading-none mb-1 ${loading && ['stat-total','stat-high','stat-medium','stat-low'].includes(card.id) ? 'animate-pulse' : ''}`}>
            {card.value}
          </p>
          <p className="text-xs text-muted-foreground">{card.subtext}</p>

          <div className={`mt-3 pt-3 border-t border-border/50`}>
            <p className={`text-xs font-500 ${card.trendUp ? 'text-risk-low' : 'text-risk-high'}`}>
              {card.trend}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}