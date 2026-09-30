import { NextRequest } from 'next/server';
import { q, ok, fail } from '@/lib/db';

// PATCH /api/db/interventions/[id] {status, studentId?}
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const b = await request.json();
    if (!b.status) return fail('status wajib diisi', 400);
    await q('UPDATE interventions SET status = ? WHERE id = ?', [b.status, id]);
    if (b.studentId) {
      await q('UPDATE students SET intervention_status = ? WHERE id = ?', [b.status, b.studentId]);
    }
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memperbarui intervensi');
  }
}
