'use client';

import React, { useState } from 'react';
import Icon from '@/components/ui/AppIcon';
import DatasetTable from '@/app/student-management/components/DatasetTable';
import DatasetImport from '@/app/student-management/components/DatasetImport';
import { studentService } from '@/lib/studentService';
import { useAuth } from '@/contexts/AuthContext';
import { hasPermission } from '@/lib/rbac';

type ActiveTab = 'dataset' | 'import';

export default function DatasheetContent() {
  const { appUser } = useAuth();
  const canImport = hasPermission(appUser?.role, 'dataset:write');
  const [activeTab, setActiveTab] = useState<ActiveTab>('dataset');
  const [datasetCount, setDatasetCount] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  React.useEffect(() => {
    studentService.getDatasetCount().then(setDatasetCount);
  }, [refreshKey]);

  const handleImportComplete = () => {
    setRefreshKey(k => k + 1);
    setActiveTab('dataset');
  };

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-700 text-foreground">Datasheet Mahasiswa</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {datasetCount > 0
              ? `${datasetCount.toLocaleString('id-ID')} records dataset PKL tersinkronisasi`
              : 'Dataset mentah untuk training & analisis model AWEL-PSO'}
          </p>
        </div>
        <div className="flex items-center gap-1 bg-muted/30 rounded-xl p-1 border border-border w-fit">
          {([
            { id: 'dataset', label: 'Dataset PKL', icon: 'CircleStackIcon', show: true },
            { id: 'import', label: 'Import Dataset', icon: 'ArrowUpTrayIcon', show: canImport },
          ] as { id: ActiveTab; label: string; icon: string; show: boolean }[])
            .filter(t => t.show)
            .map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-600 transition-all ${
                activeTab === tab.id
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon name={tab.icon as Parameters<typeof Icon>[0]['name']} size={15} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'dataset' || !canImport ? (
        <DatasetTable refreshKey={refreshKey} />
      ) : (
        <DatasetImport onImportComplete={handleImportComplete} currentCount={datasetCount} />
      )}
    </div>
  );
}
