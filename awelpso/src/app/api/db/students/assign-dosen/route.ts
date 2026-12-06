import { NextRequest } from 'next/server';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser, logAudit } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

// POST /api/db/students/assign-dosen { studentIds: string[], dosen_id: string | null }
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'students:assign_dosen')) {
      return fail('Hanya Admin atau Program Studi yang dapat menugaskan Dosen Wali', 403);
    }

    const b = await request.json().catch(() => ({}));
    const studentIds: string[] = Array.isArray(b.studentIds)
      ? b.studentIds.filter((id: unknown) => typeof id === 'string' && id.trim() !== '')
      : [];
    if (studentIds.length === 0) {
      return fail('Pilih minimal 1 mahasiswa', 400);
    }
    if (studentIds.length > 500) {
      return fail('Maksimal 500 mahasiswa sekaligus', 400);
    }

    const dosenId: string | null = b.dosen_id ? String(b.dosen_id).trim() : null;
    let dosenLabel = 'Tanpa Dosen Wali';
    if (dosenId) {
      const d = await q<any[]>(
        'SELECT id, full_name, email, role FROM user_profiles WHERE id = ? AND is_active = 1',
        [dosenId]
      );
      if (!d[0]) return fail('Dosen Wali tidak ditemukan atau tidak aktif', 400);
      if (d[0].role !== 'Dosen Wali') return fail('User yang dipilih bukan Dosen Wali', 400);
      dosenLabel = d[0].full_name || d[0].email;
    }

    const placeholders = studentIds.map(() => '?').join(', ');
    if (me.role === 'Program Studi' && me.program_studi) {
      const outOfScope = await q<any[]>(
        `SELECT COUNT(*) AS c FROM students WHERE id IN (${placeholders}) AND program_studi <> ?`,
        [...studentIds, me.program_studi]
      );
      if (Number(outOfScope[0]?.c || 0) > 0) {
        return fail('Akses ditolak: ada mahasiswa di luar program studi Anda', 403);
      }
    }

    await q(
      `UPDATE students SET dosen_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id IN (${placeholders})`,
      [dosenId, ...studentIds]
    );

    await logAudit(me, 'assign_dosen', {
      detail: `Tugaskan ${studentIds.length} mahasiswa ke ${dosenLabel}`,
    });

    return ok({ success: true, updated: studentIds.length });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menugaskan Dosen Wali');
  }
}
