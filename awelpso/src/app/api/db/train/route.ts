import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

// Kolom fitur + label persis FEATURE_COLUMNS backend + TARGET_COLUMN.
const FEATURE_COLS = [
  'status_perkawinan', 'jalur_masuk_perguruan_tinggi', 'prioritas_pilihan_program_studi',
  'program_studi', 'waktu_perkuliahan', 'pendidikan_terakhir', 'kewarganegaraan',
  'pendidikan_ibu', 'pendidikan_ayah', 'pekerjaan_ibu', 'pekerjaan_ayah',
  'stabilitas_tempat_tinggal', 'kebutuhan_dukungan_akademik_khusus', 'riwayat_tunggakan_ukt',
  'kelancaran_pembayaran_ukt', 'jenis_kelamin', 'status_beasiswa', 'usia_saat_masuk_kuliah',
  'mahasiswa_internasional',
  'sks_rekognisi_semester_1', 'mata_kuliah_diambil_semester_1', 'aktivitas_evaluasi_semester_1',
  'mata_kuliah_lulus_semester_1', 'nilai_akademik_semester_1', 'mata_kuliah_tanpa_evaluasi_semester_1',
  'sks_rekognisi_semester_2', 'mata_kuliah_diambil_semester_2', 'aktivitas_evaluasi_semester_2',
  'mata_kuliah_lulus_semester_2', 'nilai_akademik_semester_2', 'mata_kuliah_tanpa_evaluasi_semester_2',
  'motivasi_belajar', 'stres_akademik', 'niat_berhenti_kuliah', 'status_mahasiswa',
];

function backendBaseUrl(): string {
  const env = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (env) return env.replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('NEXT_PUBLIC_API_URL belum di-set di production');
  }
  return 'http://localhost:8005';
}

// POST /api/db/train {version_name, pso_particles, ...}
// Ambil SELURUH datasheet MySQL lalu teruskan ke BE POST /api/train/records.
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me || me.role !== 'Admin') return fail('Hanya Admin', 403);
    const params = await request.json().catch(() => ({}));

    const rows: any[] = [];
    const pageSize = 500;
    let page = 0;
    for (;;) {
      const batch = await q<any[]>(
        `SELECT ${FEATURE_COLS.join(', ')} FROM student_dataset LIMIT ? OFFSET ?`,
        [pageSize, page * pageSize]
      );
      if (!batch.length) break;
      rows.push(...batch);
      if (batch.length < pageSize) break;
      page += 1;
      if (page > 20) break; // pengaman: maks ~10rb baris
    }

    if (rows.length < 50) {
      return fail(`Datasheet MySQL hanya ${rows.length} baris (minimum 50 untuk training)`, 400);
    }

    const res = await fetch(`${backendBaseUrl()}/api/train/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...params, records: rows }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return fail(json?.detail || json?.error || `Backend status ${res.status}`, res.status);
    return ok({ ...json, source: 'mysql Datasheet', rows: rows.length });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memulai training dari datasheet');
  }
}
