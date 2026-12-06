import { NextRequest } from 'next/server';
import { q, ok, fail } from '@/lib/db';
import { canAccessStudent, getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

// PATCH /api/db/interventions/[id] {status, studentId?}
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'interventions:write')) {
      return fail('Anda tidak memiliki izin mengubah intervensi', 403);
    }

    const { id } = await params;
    const b = await request.json();
    if (!b.status) return fail('status wajib diisi', 400);

    const rows = await q<any[]>(
      `SELECT i.id, i.student_id, s.nim, s.dosen_id, s.program_studi
       FROM interventions i
       JOIN students s ON s.id = i.student_id
       WHERE i.id = ?`,
      [id]
    );
    const intv = rows[0];
    if (!intv) return fail('Intervensi tidak ditemukan', 404);

    const denied = canAccessStudent(me, {
      nim: intv.nim,
      dosen_id: intv.dosen_id || null,
      program_studi: intv.program_studi || null,
    });
    if (denied) return fail(denied, 403);

    await q('UPDATE interventions SET status = ? WHERE id = ?', [b.status, id]);
    await q('UPDATE students SET intervention_status = ? WHERE id = ?', [b.status, intv.student_id]);
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memperbarui intervensi');
  }
}
