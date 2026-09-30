'use client';

import React, { useState } from 'react';
import AppLayout from '@/components/AppLayout';
import Icon from '@/components/ui/AppIcon';
import PredictionFormWizard from './components/PredictionFormWizard';
import BatchPredictionExcel from './components/BatchPredictionExcel';

export default function StudentPredictionFormPage() {
  const [activeTab, setActiveTab] = useState<'single' | 'batch'>('single');

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Navigation Tabs Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <h1 className="text-2xl font-700 text-foreground">Prediksi Risiko Dropout (AWEL-PSO)</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Pilih metode inferensi: input formulir per mahasiswa atau unggah berkas Excel/CSV untuk analisis massal.
            </p>
          </div>

          <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-xl border border-border">
            <button
              onClick={() => setActiveTab('single')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-700 transition-all ${
                activeTab === 'single'
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon name="UserIcon" size={15} />
              <span>Prediksi Mandiri (Form)</span>
            </button>

            <button
              onClick={() => setActiveTab('batch')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-700 transition-all ${
                activeTab === 'batch'
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon name="DocumentChartBarIcon" size={15} />
              <span>Prediksi Batch (Excel / CSV)</span>
            </button>
          </div>
        </div>

        {/* Content Tabs */}
        {activeTab === 'single' ? (
          <PredictionFormWizard />
        ) : (
          <BatchPredictionExcel />
        )}
      </div>
    </AppLayout>
  );
}