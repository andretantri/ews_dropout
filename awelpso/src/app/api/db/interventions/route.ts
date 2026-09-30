import { NextRequest } from 'next/server';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser, isPrivileged } from '@/lib/auth';

// GET /api/db/interventions?studentId= -> daftar intervensi (sesuai hak akses)
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const studentId = new URL(request.url).searchParams.get('studentId');
    if (!studentId) return fail('studentId wajib diisi', 400);
    if (!isPrivileged(me)) {
      const s = await q<any[]>('SELECT nim, dosen_id FROM students WHERE id = ?', [studentId]);
      if (!s[0]) return fail('Mahasiswa tidak ditemukan', 404);
      if (me.role === 'Mahasiswa') {
        if (!me.student_nim || me.student_nim !== s[0].nim) return fail('Akses ditolak', 403);
      } else if (!s[0].dosen_id || s[0].dosen_id !== me.id) {
        return fail('Akses ditolak', 403);
      }
    }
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
    if (me.role === 'Mahasiswa') return fail('Mahasiswa tidak dapat membuat intervensi', 403);
    const b = await request.json();
    if (!b.student_id || !b.jenis) return fail('student_id dan jenis wajib diisi', 400);
    const idRows = await q<any[]>('SELECT UUID() AS id');
    const id = idRows[0].id;
    await q(
      `INSERT INTO interventions (id, student_id, jenis, tanggal, status, dosen, catatan)
       VALUES (?,?,?,?,?,?,?)`,
      [id, b.student_id, b.jenis, b.tanggal || new Date().toISOString().slice(0, 10),
        b.status || 'Belum Dilakukan', b.dosen || '', b.catatan || '']
    );
    await q('UPDATE students SET intervention_status = ? WHERE id = ?', [b.status || 'Belum Dilakukan', b.student_id]);
    const rows = await q<any[]>('SELECT * FROM interventions WHERE id = ?', [id]);
    return ok(rows[0]);
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan intervensi');
  }
}
