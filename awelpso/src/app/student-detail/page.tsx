import { Suspense } from 'react';
import AppLayout from '@/components/AppLayout';
import StudentDetailContent from './components/StudentDetailContent';

export default function StudentDetailPage() {
  return (
    <AppLayout>
      <Suspense fallback={
        <div className="flex items-center justify-center py-24">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      }>
        <StudentDetailContent />
      </Suspense>
    </AppLayout>
  );
}