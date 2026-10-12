import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser, isPrivileged, logAudit } from '@/lib/auth';

// GET /api/db/predictions?page&pageSize&risk&search -> riwayat + join students (sesuai hak akses)
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, num(searchParams.get('page'), 1));
    const pageSize = Math.min(100, Math.max(1, num(searchParams.get('pageSize'), 20)));
    const risk = searchParams.get('risk') || 'all';
    const search = (searchParams.get('search') || '').toLowerCase();

    const where: string[] = [];
    const params: any[] = [];
    if (risk !== 'all') {
      where.push('p.risk_level = ?');
      params.push(risk);
    }
    if (!isPrivileged(me)) {
      if (me.role === 'Mahasiswa') {
        if (!me.student_nim) return ok({ rows: [], count: 0 });
        where.push('s.nim = ?');
        params.push(me.student_nim);
      } else {
        where.push('s.dosen_id = ?');
        params.push(me.id);
      }
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const countRows = await q<any[]>(
      `SELECT COUNT(*) AS c FROM predictions p JOIN students s ON s.id = p.student_id ${whereSql}`,
      params
    );
    const rows = await q<any[]>(
      `SELECT p.*, s.nim AS student_nim, s.nama AS student_nama, s.program_studi, s.angkatan
       FROM predictions p JOIN students s ON s.id = p.student_id
       ${whereSql} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    );

    let filtered = rows.map(r => ({ ...r, probability: num(r.probability) }));
    if (search) {
      filtered = filtered.filter(
        r =>
          (r.student_nama || '').toLowerCase().includes(search) ||
          (r.student_nim || '').includes(search)
      );
    }
    return ok({ rows: filtered, count: num(countRows[0]?.c) });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat riwayat');
  }
}

// POST /api/db/predictions {nim,nama,...} -> upsert student + insert prediction
// Mahasiswa dipaksa memakai NIM sendiri; Dosen otomatis menjadi dosen wali
// bila mahasiswa belum punya penanggung jawab.
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const b = await request.json();
    let nim = b.nim;
    if (me && me.role === 'Mahasiswa') {
      if (!me.student_nim) return fail('Akun belum tertaut ke NIM mahasiswa', 403);
      nim = me.student_nim;
    }
    if (!nim || !b.nama) return fail('NIM dan nama wajib diisi', 400);

    let prob = num(b.probability);
    if (prob <= 1) prob = Math.round(prob * 10000) / 100;
    else prob = Math.round(prob * 100) / 100;

    const today = new Date().toISOString().slice(0, 10);
    const existing = await q<any[]>('SELECT id, dosen_id FROM students WHERE nim = ?', [nim]);
    let studentId: string | null = existing[0]?.id ?? null;

    if (studentId) {
      await q(
        `UPDATE students SET nama=?, program_studi=?, angkatan=?, risk_level=?, probability=?,
          last_prediction=?, ipk=?, semester=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [b.nama, b.programStudi || '', b.angkatan || '', b.riskLevel || 'Low Risk', prob,
          today, num(b.ipk), num(b.semester, 1), studentId]
      );
      // Dosen yang memprediksi otomatis menjadi wali bila belum ada
      if (me && me.role === 'Dosen Wali' && !existing[0]?.dosen_id) {
        await q('UPDATE students SET dosen_id = ? WHERE id = ?', [me.id, studentId]);
      }
    } else {
      const idRows = await q<any[]>('SELECT UUID() AS id');
      studentId = idRows[0].id;
      await q(
        `INSERT INTO students (id, nim, nama, program_studi, angkatan, gender, risk_level,
          probability, last_prediction, intervention_status, ipk, semester, dosen_id)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [studentId, nim, b.nama, b.programStudi || '', b.angkatan || '',
          b.gender === 'P' ? 'P' : 'L', b.riskLevel || 'Low Risk', prob, today,
          'Belum Dilakukan', num(b.ipk), num(b.semester, 1),
          me && me.role === 'Dosen Wali' ? me.id : null]
      );
    }

    await q(
      `INSERT INTO predictions (student_id, tanggal, probability, risk_level, prediction, model_version)
       VALUES (?,?,?,?,?,?)`,
      [studentId, today, prob, b.riskLevel || 'Low Risk', b.prediction || 'Tidak Dropout',
        b.modelVersion || 'AWEL-PSO-v1.0']
    );

    await logAudit(me, 'predict', {
      student_id: studentId,
      nim,
      detail: `${b.prediction || ''} ${(Number(prob) || 0).toFixed(1)}% via ${b.modelVersion || ''}`,
    });

    return ok({ studentId });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan prediksi');
  }
}
