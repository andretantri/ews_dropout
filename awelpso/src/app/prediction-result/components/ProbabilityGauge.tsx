'use client';

import React from 'react';
import type { RiskLevel } from '@/lib/studentService';

interface Props {
  probability: number;
  riskLevel: RiskLevel;
}

export default function ProbabilityGauge({ probability, riskLevel }: Props) {
  const percentage = probability * 100;
  const radius = 70;
  const strokeWidth = 12;
  const circumference = Math.PI * radius; // half circle
  const offset = circumference - (percentage / 100) * circumference;

  const colorMap: Record<string, string> = {
    'High Risk': 'var(--risk-high)',
    'Medium Risk': 'var(--risk-medium)',
    'Low Risk': 'var(--risk-low)',
  };

  const gaugeColor = colorMap[riskLevel] || 'var(--primary)';

  return (
    <div className="flex flex-col items-center">
      <svg width="180" height="100" viewBox="0 0 180 100">
        {/* Track */}
        <path
          d={`M ${strokeWidth / 2} 90 A ${radius} ${radius} 0 0 1 ${180 - strokeWidth / 2} 90`}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {/* Fill */}
        <path
          d={`M ${strokeWidth / 2} 90 A ${radius} ${radius} 0 0 1 ${180 - strokeWidth / 2} 90`}
          fill="none"
          stroke={gaugeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1.2s ease-out' }}
        />
        {/* Center text */}
        <text x="90" y="78" textAnchor="middle" fontSize="26" fontWeight="700" fill="var(--foreground)" fontFamily="var(--font-sans)">
          {percentage.toFixed(1)}%
        </text>
        <text x="90" y="96" textAnchor="middle" fontSize="10" fill="var(--muted-foreground)" fontFamily="var(--font-sans)">
          Probabilitas Dropout
        </text>
      </svg>
      <div className="flex items-center justify-between w-full max-w-[180px] mt-1">
        <span className="text-xs text-muted-foreground">0%</span>
        <span className="text-xs text-muted-foreground">100%</span>
      </div>
    </div>
  );
}