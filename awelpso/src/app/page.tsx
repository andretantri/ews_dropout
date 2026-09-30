import AppLayout from '@/components/AppLayout';
import DashboardStats from './components/DashboardStats';
import DashboardCharts from './components/DashboardCharts';
import RecentActivity from './components/RecentActivity';

export default function DashboardPage() {
  return (
    <AppLayout>
      <div className="space-y-6 animate-slide-up">
        {/* Page header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-700 text-foreground">Dashboard EWS</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              AWEL-PSO Early Warning System — Pemantauan Risiko Dropout Mahasiswa
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-risk-low animate-pulse" style={{ backgroundColor: 'var(--risk-low)' }} />
            Diperbarui: 23 Sep 2026, 09:40
          </div>
        </div>

        <DashboardStats />
        <DashboardCharts />
        <RecentActivity />
      </div>
    </AppLayout>
  );
}