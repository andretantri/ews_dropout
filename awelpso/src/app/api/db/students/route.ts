import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser, isPrivileged } from '@/lib/auth';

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

// GET /api/db/students -> daftar mahasiswa sesuai hak akses role:
// Admin/Prodi = semua; Dosen = bimbingan sendiri; Mahasiswa = dirinya sendiri.
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    let sql = 'SELECT * FROM students';
    const params: any[] = [];
    if (!isPrivileged(me)) {
      if (me.role === 'Mahasiswa') {
        if (!me.student_nim) return ok([]);
        sql += ' WHERE nim = ?';
        params.push(me.student_nim);
      } else {
        // Dosen Wali (dan role lain): hanya mahasiswa bimbingannya
        sql += ' WHERE dosen_id = ?';
        params.push(me.id);
      }
    }
    sql += ' ORDER BY probability DESC';
    const rows = await q<any[]>(sql, params);
    return ok(rows.map(mapStudent));
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat mahasiswa');
  }
}
