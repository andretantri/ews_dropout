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
  };
}

// GET /api/db/students -> daftar mahasiswa sesuai hak akses role
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);

    const scope = studentScopeCondition(me);
    if (scope.empty) return ok([]);

    const whereSql = scope.clause ? `WHERE ${scope.clause}` : '';
    const rows = await q<any[]>(
      `SELECT * FROM students ${whereSql} ORDER BY probability DESC`,
      scope.params
    );
    return ok(rows.map(mapStudent));
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat mahasiswa');
  }
}
