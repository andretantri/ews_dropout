'use client';

import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

interface DataItem {
  semester: string;
  dropout: number;
  berisiko: number;
}

interface Props {
  data: DataItem[];
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg shadow-card-hover p-3">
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

export default function TrendLineChart({ data }: Props) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="semester" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={30} />
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ fontSize: '11px' }} />
        <Line
          type="monotone"
          dataKey="dropout"
          name="Dropout"
          stroke="var(--risk-high)"
          strokeWidth={2}
          dot={{ r: 3, fill: 'var(--risk-high)' }}
          activeDot={{ r: 5 }}
        />
        <Line
          type="monotone"
          dataKey="berisiko"
          name="Berisiko"
          stroke="var(--risk-medium)"
          strokeWidth={2}
          strokeDasharray="5 3"
          dot={{ r: 3, fill: 'var(--risk-medium)' }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}