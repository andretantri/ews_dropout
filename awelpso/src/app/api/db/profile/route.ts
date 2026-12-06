import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { DEFAULT_RISK_THRESHOLDS, FALLBACK_PRODI } from '@/lib/reference';
import {
  canAccessStudent,
  getSessionUser,
  logAudit,
  studentScopeCondition,
} from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

function mapStudent(r: any) {
  return {
    ...r,
    probability: num(r.probability),
    ipk: num(r.ipk),
    semester: num(r.semester),
    last_prediction: r.last_prediction ? String(r.last_prediction).slice(0, 10) : null,
  };
}

// GET /api/db/profile?id= -> profil lengkap (hanya baris students nyata).
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const id = new URL(request.url).searchParams.get('id');

    let thresholds = { ...DEFAULT_RISK_THRESHOLDS };
    try {
      const tRow = await q<any[]>('SELECT `value` FROM app_settings WHERE `key` = ?', ['risk_thresholds']);
      const v = typeof tRow[0]?.value === 'string' ? JSON.parse(tRow[0].value) : tRow[0]?.value;
      if (typeof v?.high === 'number' && typeof v?.medium === 'number') thresholds = v;
    } catch { /* fallback default terpusat */ }

    if (id) {
      const std = await q<any[]>('SELECT * FROM students WHERE id = ? OR nim = ?', [id, id]);
      if (std[0]) {
        const denied = canAccessStudent(me, std[0]);
        if (denied) return fail(denied, 403);
        const preds = await q<any[]>('SELECT * FROM predictions WHERE student_id = ? ORDER BY tanggal DESC', [std[0].id]);
        const intvs = await q<any[]>('SELECT * FROM interventions WHERE student_id = ? ORDER BY tanggal DESC', [std[0].id]);
        await logAudit(me, 'view_profile', { student_id: std[0].id, nim: std[0].nim });
        return ok({
          student: mapStudent(std[0]),
          predictions: preds.map(p => ({ ...p, probability: num(p.probability) })),
          interventions: intvs,
        });
      }

      if (!hasPermission(me.role, 'dataset:read')) {
        return ok(null);
      }

      const ds = await q<any[]>('SELECT * FROM student_dataset WHERE id = ?', [id]);
      if (ds[0]) {
        const prodiRows = await q<any[]>('SELECT code, name FROM ref_prodi WHERE is_active = 1').catch(() => []);
        const prodiMap: Record<number, string> = { ...FALLBACK_PRODI };
        for (const r of prodiRows) prodiMap[r.code] = r.name;
        return ok({
          student: null,
          datasetRow: ds[0],
          predictions: [],
          interventions: [],
          isDatasetRow: true,
          prodiName: prodiMap[ds[0].program_studi] || null,
          thresholds,
          message: 'Baris dataset belum punya profil students — jalankan prediksi untuk membuat profil.',
        });
      }
      return ok(null);
    }

    const scope = studentScopeCondition(me);
    if (scope.empty) return ok(null);
    const whereSql = scope.clause ? `WHERE ${scope.clause}` : '';
    const first = await q<any[]>(`SELECT * FROM students ${whereSql} ORDER BY created_at DESC LIMIT 1`, scope.params);
    if (!first[0]) return ok(null);
    const preds = await q<any[]>('SELECT * FROM predictions WHERE student_id = ? ORDER BY tanggal DESC', [first[0].id]);
    const intvs = await q<any[]>('SELECT * FROM interventions WHERE student_id = ? ORDER BY tanggal DESC', [first[0].id]);
    return ok({
      student: mapStudent(first[0]),
      predictions: preds.map(p => ({ ...p, probability: num(p.probability) })),
      interventions: intvs,
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat profil');
  }
}

// POST /api/db/profile {profile} -> pastikan ada baris students, kembalikan studentId nyata
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'predictions:create')) {
      return fail('Anda tidak memiliki izin membuat profil mahasiswa', 403);
    }

    const p = await request.json();
    if (!p.nim || !p.nama) return fail('NIM dan nama wajib diisi', 400);

    const existing = await q<any[]>('SELECT id, nim, dosen_id, program_studi FROM students WHERE id = ? OR nim = ?', [p.id || '', p.nim]);
    if (existing[0]?.id) {
      const denied = canAccessStudent(me, existing[0]);
      if (denied) return fail(denied, 403);
      return ok({ studentId: existing[0].id });
    }

    if (me.role === 'Program Studi' && me.program_studi && p.program_studi && p.program_studi !== me.program_studi) {
      return fail('Akses ditolak: program studi tidak sesuai dengan akun Anda', 403);
    }

    const idRows = await q<any[]>('SELECT UUID() AS id');
    const studentId = idRows[0].id;
    await q(
      `INSERT INTO students (id, nim, nama, program_studi, angkatan, gender, risk_level,
        probability, last_prediction, intervention_status, ipk, semester, dosen_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        studentId,
        p.nim,
        p.nama,
        p.program_studi || '',
        p.angkatan || '',
        p.gender === 'P' ? 'P' : 'L',
        p.risk_level || 'Low Risk',
        num(p.probability),
        new Date().toISOString().slice(0, 10),
        p.intervention_status || 'Belum Dilakukan',
        num(p.ipk),
        num(p.semester, 1),
        me.role === 'Dosen Wali' ? me.id : null,
      ]
    );
    return ok({ studentId });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyiapkan data mahasiswa');
  }
}
