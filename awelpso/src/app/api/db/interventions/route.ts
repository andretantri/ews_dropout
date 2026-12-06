import { NextRequest } from 'next/server';
import { q, ok, fail } from '@/lib/db';
import { canAccessStudent, getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

// GET /api/db/interventions?studentId= -> daftar intervensi (sesuai hak akses)
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const studentId = new URL(request.url).searchParams.get('studentId');
    if (!studentId) return fail('studentId wajib diisi', 400);

    const s = await q<any[]>('SELECT nim, dosen_id, program_studi FROM students WHERE id = ?', [studentId]);
    if (!s[0]) return fail('Mahasiswa tidak ditemukan', 404);
    const denied = canAccessStudent(me, s[0]);
    if (denied) return fail(denied, 403);

    const rows = await q<any[]>(
      'SELECT * FROM interventions WHERE student_id = ? ORDER BY tanggal DESC',
      [studentId]
    );
    return ok(rows);
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat intervensi');
  }
}

// POST /api/db/interventions {student_id,jenis,tanggal,status,dosen,catatan}
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'interventions:write')) {
      return fail('Anda tidak memiliki izin membuat intervensi', 403);
    }

    const b = await request.json();
    if (!b.student_id || !b.jenis) return fail('student_id dan jenis wajib diisi', 400);

    const s = await q<any[]>('SELECT nim, dosen_id, program_studi FROM students WHERE id = ?', [b.student_id]);
    if (!s[0]) return fail('Mahasiswa tidak ditemukan', 404);
    const denied = canAccessStudent(me, s[0]);
    if (denied) return fail(denied, 403);

    const idRows = await q<any[]>('SELECT UUID() AS id');
    const id = idRows[0].id;
    await q(
      `INSERT INTO interventions (id, student_id, jenis, tanggal, status, dosen, catatan)
       VALUES (?,?,?,?,?,?,?)`,
      [
        id,
        b.student_id,
        b.jenis,
        b.tanggal || new Date().toISOString().slice(0, 10),
        b.status || 'Belum Dilakukan',
        b.dosen || me.name || '',
        b.catatan || '',
      ]
    );
    await q('UPDATE students SET intervention_status = ? WHERE id = ?', [
      b.status || 'Belum Dilakukan',
      b.student_id,
    ]);
    const rows = await q<any[]>('SELECT * FROM interventions WHERE id = ?', [id]);
    return ok(rows[0]);
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan intervensi');
  }
}
