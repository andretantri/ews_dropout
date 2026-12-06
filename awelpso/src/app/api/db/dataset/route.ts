import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

const BATCH_SIZE = 500;

function parseNumber(val: string): number | null {
  if (!val || val.trim() === '') return null;
  const n = parseFloat(val.trim().replace(',', '.'));
  return isNaN(n) ? null : n;
}

function parseInteger(val: string): number | null {
  if (!val || val.trim() === '') return null;
  const n = parseInt(val.trim(), 10);
  return isNaN(n) ? null : n;
}

const INT_COLS = new Set([
  'status_perkawinan', 'jalur_masuk_perguruan_tinggi', 'prioritas_pilihan_program_studi',
  'program_studi', 'waktu_perkuliahan', 'pendidikan_terakhir', 'kewarganegaraan',
  'pendidikan_ibu', 'pendidikan_ayah', 'pekerjaan_ibu', 'pekerjaan_ayah',
  'stabilitas_tempat_tinggal', 'kebutuhan_dukungan_akademik_khusus',
  'riwayat_tunggakan_ukt', 'kelancaran_pembayaran_ukt', 'jenis_kelamin',
  'status_beasiswa', 'usia_saat_masuk_kuliah', 'mahasiswa_internasional',
]);

// Header CSV (case-insensitive, dukung alias pendek skor_*) -> kolom DB
const COL_MAP: Record<string, string> = {
  status_perkawinan: 'status_perkawinan',
  jalur_masuk_perguruan_tinggi: 'jalur_masuk_perguruan_tinggi',
  prioritas_pilihan_program_studi: 'prioritas_pilihan_program_studi',
  program_studi: 'program_studi',
  waktu_perkuliahan: 'waktu_perkuliahan',
  pendidikan_terakhir: 'pendidikan_terakhir',
  kewarganegaraan: 'kewarganegaraan',
  pendidikan_ibu: 'pendidikan_ibu',
  pendidikan_ayah: 'pendidikan_ayah',
  pekerjaan_ibu: 'pekerjaan_ibu',
  pekerjaan_ayah: 'pekerjaan_ayah',
  stabilitas_tempat_tinggal: 'stabilitas_tempat_tinggal',
  kebutuhan_dukungan_akademik_khusus: 'kebutuhan_dukungan_akademik_khusus',
  riwayat_tunggakan_ukt: 'riwayat_tunggakan_ukt',
  kelancaran_pembayaran_ukt: 'kelancaran_pembayaran_ukt',
  jenis_kelamin: 'jenis_kelamin',
  status_beasiswa: 'status_beasiswa',
  usia_saat_masuk_kuliah: 'usia_saat_masuk_kuliah',
  mahasiswa_internasional: 'mahasiswa_internasional',
  sks_rekognisi_semester_1: 'sks_rekognisi_semester_1',
  mata_kuliah_diambil_semester_1: 'mata_kuliah_diambil_semester_1',
  aktivitas_evaluasi_semester_1: 'aktivitas_evaluasi_semester_1',
  mata_kuliah_lulus_semester_1: 'mata_kuliah_lulus_semester_1',
  nilai_akademik_semester_1: 'nilai_akademik_semester_1',
  mata_kuliah_tanpa_evaluasi_semester_1: 'mata_kuliah_tanpa_evaluasi_semester_1',
  sks_rekognisi_semester_2: 'sks_rekognisi_semester_2',
  mata_kuliah_diambil_semester_2: 'mata_kuliah_diambil_semester_2',
  aktivitas_evaluasi_semester_2: 'aktivitas_evaluasi_semester_2',
  mata_kuliah_lulus_semester_2: 'mata_kuliah_lulus_semester_2',
  nilai_akademik_semester_2: 'nilai_akademik_semester_2',
  mata_kuliah_tanpa_evaluasi_semester_2: 'mata_kuliah_tanpa_evaluasi_semester_2',
  motivasi_belajar: 'motivasi_belajar',
  stres_akademik: 'stres_akademik',
  niat_berhenti_kuliah: 'niat_berhenti_kuliah',
  status_mahasiswa: 'status_mahasiswa',
  mb1: 'mb1', mb2: 'mb2', mb3: 'mb3', mb4: 'mb4',
  sa1: 'sa1', sa2: 'sa2', sa3: 'sa3', sa4: 'sa4',
  nbk1: 'nbk1', nbk2: 'nbk2', nbk3: 'nbk3', nbk4: 'nbk4',
  rk1: 'rk1', rk2: 'rk2', rk3: 'rk3', rk4: 'rk4',
  pm1: 'pm1', pm2: 'pm2', pm3: 'pm3', pm4: 'pm4',
  bp1: 'bp1', bp2: 'bp2', bp3: 'bp3', bp4: 'bp4',
  ei1: 'ei1', ei2: 'ei2', ei3: 'ei3', ei4: 'ei4',
  bg1: 'bg1', bg2: 'bg2', bg3: 'bg3', bg4: 'bg4',
  skor_motivasi_belajar_kuesioner: 'skor_motivasi_belajar_kuesioner',
  skor_stres_akademik_kuesioner: 'skor_stres_akademik_kuesioner',
  skor_niat_berhenti_kuliah_kuesioner: 'skor_niat_berhenti_kuliah_kuesioner',
  skor_rutinitas_kerja_dan_konflik_peran: 'skor_rutinitas_kerja_dan_konflik_peran',
  skor_pragmatisme_masa_depan: 'skor_pragmatisme_masa_depan',
  skor_persepsi_lapangan_kerja_dan_branding_program_studi: 'skor_persepsi_lapangan_kerja_dan_branding_program_studi',
  skor_ekosistem_industri: 'skor_ekosistem_industri',
  skor_budaya_gender_dan_norma_sosial: 'skor_budaya_gender_dan_norma_sosial',
  // alias pendek dari template CSV
  skor_mb: 'skor_motivasi_belajar_kuesioner',
  skor_sa: 'skor_stres_akademik_kuesioner',
  skor_nbk: 'skor_niat_berhenti_kuliah_kuesioner',
  skor_rk: 'skor_rutinitas_kerja_dan_konflik_peran',
  skor_pm: 'skor_pragmatisme_masa_depan',
  skor_bp: 'skor_persepsi_lapangan_kerja_dan_branding_program_studi',
  skor_ei: 'skor_ekosistem_industri',
  skor_bg: 'skor_budaya_gender_dan_norma_sosial',
};

function parseRow(headers: string[], values: string[]): Record<string, unknown> | null {
  if (values.length < headers.length) return null;
  const row: Record<string, unknown> = {};
  for (let i = 0; i < headers.length; i++) {
    const dbCol = COL_MAP[headers[i].trim().toLowerCase()];
    if (!dbCol) continue;
    const raw = values[i] ?? '';
    if (dbCol === 'status_mahasiswa') {
      const v = raw.trim();
      if (v !== 'Dropout' && v !== 'Graduate') return null;
      row[dbCol] = v;
    } else if (INT_COLS.has(dbCol)) {
      row[dbCol] = parseInteger(raw);
    } else {
      row[dbCol] = parseNumber(raw);
    }
  }
  return row;
}

export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'dataset:read')) {
      return fail('Akses ditolak: Anda tidak memiliki izin melihat datasheet', 403);
    }

    const { searchParams } = new URL(request.url);
    const view = searchParams.get('view') || 'rows';

    if (view === 'stats') {
      const rows = await q<any[]>(
        `SELECT COUNT(*) AS total,
          SUM(status_mahasiswa = 'Dropout') AS dropout,
          SUM(status_mahasiswa = 'Graduate') AS graduate
        FROM student_dataset`
      );
      const r = rows[0] || {};
      return ok({ total: num(r.total), dropout: num(r.dropout), graduate: num(r.graduate) });
    }

    if (view === 'count') {
      const rows = await q<any[]>('SELECT COUNT(*) AS c FROM student_dataset');
      return ok({ count: num(rows[0]?.c) });
    }

    // view=rows
    const page = Math.max(1, num(searchParams.get('page'), 1));
    const pageSize = Math.min(500, Math.max(1, num(searchParams.get('pageSize'), 50)));
    const status = searchParams.get('status') || 'all';
    const where = status !== 'all' ? 'WHERE status_mahasiswa = ?' : '';
    const params = status !== 'all' ? [status] : [];
    const countRows = await q<any[]>(`SELECT COUNT(*) AS c FROM student_dataset ${where}`, params);
    const rows = await q<any[]>(
      `SELECT * FROM student_dataset ${where} ORDER BY created_at ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    );
    return ok({ rows, count: num(countRows[0]?.c) });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat dataset');
  }
}

export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'dataset:write')) return fail('Hanya Admin', 403);
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const clearExisting = formData.get('clearExisting') === 'true';
    if (!file) return fail('No file provided', 400);

    const text = await file.text();
    const lines = text.split('\n').filter(l => l.trim().length > 0);
    if (lines.length < 2) return fail('CSV file is empty or has no data rows', 400);

    const headers = lines[0].split(';').map(h => h.trim());
    if (!headers.map(h => h.toLowerCase()).includes('status_mahasiswa')) {
      return fail('Invalid CSV format: missing Status_Mahasiswa column.', 400);
    }

    if (clearExisting) {
      await q('DELETE FROM student_dataset');
    }

    let inserted = 0;
    let skipped = 0;
    const parsed: Record<string, unknown>[] = [];
    for (const line of lines.slice(1)) {
      if (!line.trim()) continue;
      const row = parseRow(headers, line.split(';'));
      if (!row) { skipped++; continue; }
      parsed.push(row);
    }

    for (let i = 0; i < parsed.length; i += BATCH_SIZE) {
      const batch = parsed.slice(i, i + BATCH_SIZE);
      const cols = Object.keys(batch[0]);
      const colList = cols.map(c => `\`${c}\``).join(', ');
      const ph = `(${cols.map(() => '?').join(', ')})`;
      const values: unknown[] = [];
      const rowsPh = batch.map(r => {
        cols.forEach(c => values.push(r[c] ?? null));
        return ph;
      }).join(', ');
      await q(`INSERT INTO student_dataset (${colList}) VALUES ${rowsPh}`, values);
      inserted += batch.length;
    }

    return ok({ success: true, inserted, skipped, total: lines.length - 1 });
  } catch (e: any) {
    return fail(e?.message || 'Import gagal');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'dataset:write')) return fail('Hanya Admin', 403);
    await q('DELETE FROM interventions');
    await q('DELETE FROM predictions');
    await q('DELETE FROM students');
    await q('DELETE FROM student_dataset');
    return ok({ success: true, message: 'Seluruh dataset dan data mahasiswa berhasil dikosongkan' });
  } catch (e: any) {
    return fail(e?.message || 'Gagal mengosongkan database');
  }
}
