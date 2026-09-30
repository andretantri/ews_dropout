'use client';

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,  } from 'recharts';

interface DataItem {
  prodi: string;
  highRisk: number;
  mediumRisk: number;
  lowRisk: number;
}

interface Props {
  data: DataItem[];
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg shadow-card-hover p-3 min-w-[160px]">
      <p className="text-xs font-600 text-foreground mb-2">{label}</p>
      {payload.map((p) => (
        <div key={`tip-${p.name}`} className="flex items-center justify-between gap-4">
          <span className="text-xs text-muted-foreground">{p.name}</span>
          <span className="text-xs font-600 font-tabular" style={{ color: p.color }}>{p.value}</span>
        </div>
      ))}
    </div>
  );
}

const shortProdi: Record<string, string> = {
  'Teknik Informatika': 'TI',
  'Akuntansi': 'AK',
  'Teknik Mesin': 'TM',
  'Manajemen Bisnis': 'MB',
  'Teknik Elektro': 'TE',
};

export default function ProdiBarChart({ data }: Props) {
  const formatted = data.map(d => ({ ...d, prodi: shortProdi[d.prodi] || d.prodi }));

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={formatted} barSize={14} barGap={2}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="prodi" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={28} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.3 }} />
        <Bar dataKey="highRisk" name="High Risk" fill="var(--risk-high)" radius={[3, 3, 0, 0]} />
        <Bar dataKey="mediumRisk" name="Medium Risk" fill="var(--risk-medium)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}