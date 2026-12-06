import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { canAccessStudent, getSessionUser, logAudit } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

function mapStudent(r: any) {
  if (!r) return null;
  return {
    ...r,
    probability: num(r.probability),
    ipk: num(r.ipk),
    semester: num(r.semester),
    last_prediction: r.last_prediction ? String(r.last_prediction).slice(0, 10) : null,
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const { id } = await params;
    const rows = await q<any[]>('SELECT * FROM students WHERE id = ?', [id]);
    const std = mapStudent(rows[0] || null);
    if (!std) return ok(null);
    const denied = canAccessStudent(me, std);
    if (denied) return fail(denied, 403);
    return ok(std);
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat mahasiswa');
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'students:delete')) return fail('Hanya Admin', 403);
    const { id } = await params;
    const rows = await q<any[]>('SELECT nim FROM students WHERE id = ?', [id]);
    await q('DELETE FROM students WHERE id = ?', [id]);
    await logAudit(me, 'delete_student', { student_id: id, nim: rows[0]?.nim || null });
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menghapus mahasiswa');
  }
}

// PATCH /api/db/students/[id] {dosen_id?} -> tugaskan dosen wali (Admin & Program Studi)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'students:assign_dosen')) {
      return fail('Hanya Admin atau Program Studi yang dapat menugaskan Dosen Wali', 403);
    }

    const { id } = await params;
    const rows = await q<any[]>('SELECT id, nim, dosen_id, program_studi FROM students WHERE id = ?', [id]);
    const std = rows[0];
    if (!std) return fail('Mahasiswa tidak ditemukan', 404);
    const denied = canAccessStudent(me, std);
    if (denied) return fail(denied, 403);

    const b = await request.json().catch(() => ({}));
    if (b.dosen_id !== undefined && b.dosen_id !== null && b.dosen_id !== '') {
      const d = await q<any[]>('SELECT id, role FROM user_profiles WHERE id = ? AND is_active = 1', [b.dosen_id]);
      if (!d[0]) return fail('Dosen tidak ditemukan', 400);
      if (d[0].role !== 'Dosen Wali') return fail('User yang dipilih bukan Dosen Wali', 400);
    }
    await q('UPDATE students SET dosen_id = ? WHERE id = ?', [b.dosen_id || null, id]);
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menugaskan dosen');
  }
}
