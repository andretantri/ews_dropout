import React from 'react';
import type { RiskLevel } from '@/lib/studentService';

interface RiskBadgeProps {
  level: RiskLevel | string;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
}

export default function RiskBadge({ level, size = 'md', showDot = true }: RiskBadgeProps) {
  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1.5',
  };

  const colorClasses: Record<string, string> = {
    'High Risk': 'bg-risk-high border-risk-high text-risk-high',
    'Medium Risk': 'bg-risk-medium border-risk-medium text-risk-medium',
    'Low Risk': 'bg-risk-low border-risk-low text-risk-low',
  };

  const dotColors: Record<string, string> = {
    'High Risk': 'var(--risk-high)',
    'Medium Risk': 'var(--risk-medium)',
    'Low Risk': 'var(--risk-low)',
  };

  const classes = colorClasses[level] || 'bg-muted text-muted-foreground border-border';
  const dotColor = dotColors[level] || 'var(--muted-foreground)';

  return (
    <span className={`inline-flex items-center gap-1.5 font-600 rounded-full border ${sizeClasses[size]} ${classes}`}>
      {showDot && (
        <span
          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: dotColor }}
        />
      )}
      {level}
    </span>
  );
}