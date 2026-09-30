'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { studentService } from '@/lib/studentService';

const RiskPieChart = dynamic(() => import('./RiskPieChart'), { ssr: false });
const ProdiBarChart = dynamic(() => import('./ProdiBarChart'), { ssr: false });
const TrendLineChart = dynamic(() => import('./TrendLineChart'), { ssr: false });

export default function DashboardCharts() {
  const [riskDistribution, setRiskDistribution] = useState<
    { name: string; value: number; color: string }[] | null
  >(null);
  const [prodiData, setProdiData] = useState<any[] | null>(null);
  const [trendData, setTrendData] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stats = await studentService.getDashboardStats();
        if (cancelled) return;
        setRiskDistribution([
          { name: 'High Risk', value: stats.highRisk, color: '#dc2626' },
          { name: 'Medium Risk', value: stats.mediumRisk, color: '#d97706' },
          { name: 'Low Risk', value: stats.lowRisk, color: '#16a34a' },
        ]);
        setProdiData(stats.byProdi || []);
        setTrendData(stats.trend || []);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Gagal memuat data chart');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="bg-card rounded-xl border border-border p-5 text-sm text-muted-foreground">
        Gagal memuat chart: {error}
      </div>
    );
  }

  if (!riskDistribution || !prodiData || !trendData) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[0, 1, 2].map(i => (
          <div key={i} className="bg-card rounded-xl border border-border p-5 animate-pulse h-64" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-3 gap-6">
      {/* Pie chart */}
      <div className="bg-card rounded-xl border border-border shadow-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-600 text-foreground">Distribusi Risiko</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Data live dari database</p>
          </div>
        </div>
        <RiskPieChart data={riskDistribution} />
        <div className="mt-4 space-y-2">
          {riskDistribution?.map((item) => (
            <div key={`legend-${item?.name}`} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item?.color }} />
                <span className="text-xs text-muted-foreground">{item?.name}</span>
              </div>
              <span className="text-xs font-600 text-foreground font-tabular">{item?.value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bar chart */}
      <div className="bg-card rounded-xl border border-border shadow-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-600 text-foreground">Risiko per Program Studi</h3>
            <p className="text-xs text-muted-foreground mt-0.5">High & Medium Risk</p>
          </div>
        </div>
        {prodiData.length > 0 ? (
          <ProdiBarChart data={prodiData} />
        ) : (
          <p className="text-xs text-muted-foreground">Belum ada data mahasiswa.</p>
        )}
      </div>

      {/* Line chart */}
      <div className="bg-card rounded-xl border border-border shadow-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-600 text-foreground">Tren Dropout & Berisiko</h3>
            <p className="text-xs text-muted-foreground mt-0.5">6 bulan terakhir (riwayat prediksi)</p>
          </div>
        </div>
        <TrendLineChart data={trendData.length > 0 ? trendData : [{ semester: '-', dropout: 0, berisiko: 0 }]} />
      </div>
    </div>
  );
}
