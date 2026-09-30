import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { DEFAULT_RISK_THRESHOLDS, FALLBACK_PRODI } from '@/lib/reference';
import { getSessionUser, isPrivileged, logAudit } from '@/lib/auth';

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
// Baris student_dataset mentah TIDAK lagi disintesis jadi profil palsu.
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const id = new URL(request.url).searchParams.get('id');

    const denyStudent = (nim: string, dosenId: string | null): string | null => {
      if (!me || isPrivileged(me)) return null;
      if (me.role === 'Mahasiswa') {
        return me.student_nim && me.student_nim === nim ? null : 'Akses ditolak: bukan data Anda';
      }
      return dosenId && dosenId === me.id ? null : 'Akses ditolak: bukan mahasiswa bimbingan Anda';
    };

    // Threshold risiko dari app_settings (bisa diubah via menu Referensi Data)
    let thresholds = { ...DEFAULT_RISK_THRESHOLDS };
    try {
      const tRow = await q<any[]>('SELECT `value` FROM app_settings WHERE `key` = ?', ['risk_thresholds']);
      const v = typeof tRow[0]?.value === 'string' ? JSON.parse(tRow[0].value) : tRow[0]?.value;
      if (typeof v?.high === 'number' && typeof v?.medium === 'number') thresholds = v;
    } catch { /* fallback default terpusat */ }

    if (id) {
      const std = await q<any[]>('SELECT * FROM students WHERE id = ? OR nim = ?', [id, id]);
      if (std[0]) {
        const denied = denyStudent(std[0].nim, std[0].dosen_id || null);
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
      // Dataset mentah: kembalikan info jujur agar UI bisa mengarahkan ke form prediksi,
      // bukan profil sintesis dengan nama/NIM palsu.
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

    let firstSql = 'SELECT * FROM students';
    const firstParams: any[] = [];
    if (!isPrivileged(me)) {
      if (me.role === 'Mahasiswa') {
        if (!me.student_nim) return ok(null);
        firstSql += ' WHERE nim = ?';
        firstParams.push(me.student_nim);
      } else {
        firstSql += ' WHERE dosen_id = ?';
        firstParams.push(me.id);
      }
    }
    const first = await q<any[]>(`${firstSql} ORDER BY created_at DESC LIMIT 1`, firstParams);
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

// POST /api/db/profile/ensure {profile} -> pastikan ada baris students, kembalikan studentId nyata
export async function POST(request: NextRequest) {
  try {
    const p = await request.json();
    const existing = await q<any[]>('SELECT id FROM students WHERE id = ? OR nim = ?', [p.id, p.nim]);
    if (existing[0]?.id) return ok({ studentId: existing[0].id });
    const idRows = await q<any[]>('SELECT UUID() AS id');
    const studentId = idRows[0].id;
    await q(
      `INSERT INTO students (id, nim, nama, program_studi, angkatan, gender, risk_level,
        probability, last_prediction, intervention_status, ipk, semester)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [studentId, p.nim, p.nama, p.program_studi, p.angkatan, p.gender === 'P' ? 'P' : 'L',
        p.risk_level, num(p.probability), new Date().toISOString().slice(0, 10),
        p.intervention_status || 'Belum Dilakukan', num(p.ipk), num(p.semester, 1)]
    );
    return ok({ studentId });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyiapkan data mahasiswa');
  }
}
