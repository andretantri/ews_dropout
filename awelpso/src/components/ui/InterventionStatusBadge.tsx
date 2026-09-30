import React from 'react';

type InterventionStatus = 'Belum Dilakukan' | 'Proses' | 'Selesai';

interface Props {
  status: InterventionStatus;
}

export default function InterventionStatusBadge({ status }: Props) {
  const classes: Record<InterventionStatus, string> = {
    'Belum Dilakukan': 'bg-muted text-muted-foreground border-border',
    'Proses': 'bg-risk-medium border-risk-medium text-risk-medium',
    'Selesai': 'bg-risk-low border-risk-low text-risk-low',
  };

  return (
    <span className={`inline-flex items-center text-xs font-600 px-2.5 py-1 rounded-full border ${classes[status]}`}>
      {status}
    </span>
  );
}