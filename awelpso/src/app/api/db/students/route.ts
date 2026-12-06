import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser, studentScopeCondition } from '@/lib/auth';

function mapStudent(r: any) {
  if (!r) return null;
  return {
    ...r,
    probability: num(r.probability),
    ipk: num(r.ipk),
    semester: num(r.semester),
    last_prediction: r.last_prediction ? String(r.last_prediction).slice(0, 10) : null,
    dosen_nama: r.dosen_nama || null,
  };
}

// GET /api/db/students -> daftar mahasiswa sesuai hak akses role (+ nama dosen wali)
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);

    const scope = studentScopeCondition(me, 's');
    if (scope.empty) return ok([]);

    const whereSql = scope.clause ? `WHERE ${scope.clause}` : '';
    const rows = await q<any[]>(
      `SELECT s.*, d.full_name AS dosen_nama
       FROM students s
       LEFT JOIN user_profiles d ON d.id = s.dosen_id
       ${whereSql}
       ORDER BY s.probability DESC`,
      scope.params
    );
    return ok(rows.map(mapStudent));
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat mahasiswa');
  }
}
