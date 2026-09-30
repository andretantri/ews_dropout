import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser, isPrivileged } from '@/lib/auth';
import type { NextRequest } from 'next/server';

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// GET /api/db/dashboard-stats -> ringkasan live + tren 6 bulan, dilingkupi hak akses:
// Admin/Prodi = semua; Dosen = bimbingan sendiri; Mahasiswa = dirinya sendiri.
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);

    let studentWhere = '';
    const studentParams: any[] = [];
    let predWhere = '';
    const predParams: any[] = [];
    if (!isPrivileged(me)) {
      if (me.role === 'Mahasiswa') {
        if (!me.student_nim) {
          return ok({ totalMahasiswa: 0, highRisk: 0, mediumRisk: 0, lowRisk: 0, datasetTotal: 0, byProdi: [], trend: [] });
        }
        studentWhere = 'WHERE nim = ?';
        studentParams.push(me.student_nim);
        predWhere = 'AND s.nim = ?';
        predParams.push(me.student_nim);
      } else {
        studentWhere = 'WHERE dosen_id = ?';
        studentParams.push(me.id);
        predWhere = 'AND s.dosen_id = ?';
        predParams.push(me.id);
      }
    }

    const counts = await q<any[]>(
      `SELECT COUNT(*) AS total,
        SUM(risk_level = 'High Risk') AS highRisk,
        SUM(risk_level = 'Medium Risk') AS mediumRisk,
        SUM(risk_level = 'Low Risk') AS lowRisk
      FROM students ${studentWhere}`,
      studentParams
    );
    const c = counts[0] || {};

    const prodi = await q<any[]>(
      `SELECT program_studi AS prodi,
        SUM(risk_level = 'High Risk') AS highRisk,
        SUM(risk_level = 'Medium Risk') AS mediumRisk,
        SUM(risk_level = 'Low Risk') AS lowRisk,
        COUNT(*) AS total
      FROM students ${studentWhere} GROUP BY program_studi ORDER BY total DESC LIMIT 8`,
      studentParams
    );

    const trendRows = await q<any[]>(
      `SELECT DATE_FORMAT(p.created_at, '%Y-%m') AS m,
        SUM(p.prediction = 'Dropout') AS dropout,
        SUM(p.risk_level IN ('High Risk', 'Medium Risk')) AS berisiko
      FROM predictions p JOIN students s ON s.id = p.student_id
      WHERE p.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH) ${predWhere}
      GROUP BY m ORDER BY m`,
      predParams
    );
    const byMonth: Record<string, any> = Object.fromEntries(trendRows.map(r => [r.m, r]));
    const trend: { semester: string; dropout: number; berisiko: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const row = byMonth[key];
      trend.push({
        semester: `${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`,
        dropout: num(row?.dropout),
        berisiko: num(row?.berisiko),
      });
    }

    const ds = await q<any[]>('SELECT COUNT(*) AS c FROM student_dataset');

    return ok({
      totalMahasiswa: num(c.total),
      highRisk: num(c.highRisk),
      mediumRisk: num(c.mediumRisk),
      lowRisk: num(c.lowRisk),
      datasetTotal: num(ds[0]?.c),
      byProdi: prodi.map(r => ({
        prodi: r.prodi || '-',
        highRisk: num(r.highRisk),
        mediumRisk: num(r.mediumRisk),
        lowRisk: num(r.lowRisk),
      })),
      trend,
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat statistik');
  }
}
