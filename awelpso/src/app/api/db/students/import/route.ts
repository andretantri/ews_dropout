import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser, logAudit } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

interface StudentAccountConfig {
  password_mode: 'nim_suffix' | 'fixed';
  password_suffix: string;
  fixed_password: string;
  email_domain: string;
}

const DEFAULT_CONFIG: StudentAccountConfig = {
  password_mode: 'nim_suffix',
  password_suffix: '@awelpso!2026',
  fixed_password: '',
  email_domain: 'student.politeknik.ac.id',
};

async function loadAccountConfig(): Promise<StudentAccountConfig> {
  try {
    const rows = await q<any[]>('SELECT `value` FROM app_settings WHERE `key` = ?', ['student_account_config']);
    if (!rows[0]) return DEFAULT_CONFIG;
    const raw = typeof rows[0].value === 'string' ? JSON.parse(rows[0].value) : rows[0].value;
    return {
      password_mode: raw?.password_mode === 'fixed' ? 'fixed' : 'nim_suffix',
      password_suffix: String(raw?.password_suffix || '@awelpso!2026'),
      fixed_password: String(raw?.fixed_password || ''),
      email_domain: String(raw?.email_domain || 'student.politeknik.ac.id'),
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function buildPasswordHint(cfg: StudentAccountConfig): string {
  if (cfg.password_mode === 'fixed' && cfg.fixed_password) {
    return 'Password tetap sesuai pengaturan Admin (Referensi Data → Pengaturan)';
  }
  return `<NIM>${cfg.password_suffix || '@awelpso!2026'}`;
}

function parseGender(raw: string): 'L' | 'P' {
  const v = (raw || '').trim().toLowerCase();
  if (v === 'p' || v === 'perempuan' || v === '0' || v === 'f' || v === 'female') return 'P';
  return 'L';
}

// GET /api/db/students/import -> info format password default aktif
export async function GET(request: NextRequest) {
  const me = await getSessionUser(request);
  if (!me) return fail('Belum login', 401);
  if (!hasPermission(me.role, 'students:import')) return fail('Akses ditolak', 403);
  const cfg = await loadAccountConfig();
  return ok({
    password_mode: cfg.password_mode,
    email_domain: cfg.email_domain,
    password_hint: buildPasswordHint(cfg),
  });
}

// POST /api/db/students/import -> import CSV master mahasiswa + auto-buat akun Mahasiswa
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'students:import')) {
      return fail('Anda tidak memiliki izin mengimpor data mahasiswa', 403);
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) return fail('File CSV wajib dipilih', 400);

    const text = (await file.text()).replace(/^\uFEFF/, '');
    const lines = text.split(/\r\n|\n/).filter(l => l.trim().length > 0);
    if (lines.length < 2) return fail('File CSV kosong atau tidak memiliki baris data', 400);

    const separator = lines[0].includes(';') ? ';' : ',';
    const headers = lines[0].split(separator).map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());

    const idx = (names: string[]) => headers.findIndex(h => names.includes(h));
    const iNim = idx(['nim']);
    const iNama = idx(['nama', 'nama_lengkap', 'full_name']);
    const iProdi = idx(['program_studi', 'prodi']);
    const iAngkatan = idx(['angkatan', 'tahun_masuk']);
    const iGender = idx(['gender', 'jenis_kelamin']);
    const iEmail = idx(['email']);
    const iDosen = idx(['dosen_wali_email', 'dosen_email', 'email_dosen']);

    if (iNim === -1 || iNama === -1 || iProdi === -1 || iAngkatan === -1) {
      return fail('Header CSV wajib memuat: NIM, Nama, Program_Studi, Angkatan', 400);
    }

    const cfg = await loadAccountConfig();
    const dosenRows = await q<any[]>(
      'SELECT id, LOWER(TRIM(email)) AS email FROM user_profiles WHERE role = ? AND is_active = 1',
      ['Dosen Wali']
    );
    const dosenByEmail = new Map<string, string>(dosenRows.map(d => [d.email, d.id]));

    let studentsInserted = 0;
    let studentsUpdated = 0;
    let accountsCreated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let r = 1; r < lines.length; r++) {
      const parts = lines[r].split(separator).map(p => p.trim().replace(/^"|"$/g, ''));
      const nim = (parts[iNim] || '').replace(/\D/g, '');
      const nama = parts[iNama] || '';
      const prodi = parts[iProdi] || '';
      const angkatan = parts[iAngkatan] || '';
      const gender = iGender !== -1 ? parseGender(parts[iGender] || '') : 'L';
      const rawEmail = iEmail !== -1 ? (parts[iEmail] || '').trim().toLowerCase() : '';
      const dosenEmail = iDosen !== -1 ? (parts[iDosen] || '').trim().toLowerCase() : '';

      if (!/^\d{10}$/.test(nim) || !nama || !prodi || !angkatan) {
        skipped++;
        errors.push(`Baris ${r + 1}: NIM harus 10 digit dan Nama/Program_Studi/Angkatan wajib diisi`);
        continue;
      }

      if (me.role === 'Program Studi' && me.program_studi && prodi !== me.program_studi) {
        skipped++;
        errors.push(`Baris ${r + 1} (${nim}): Program Studi "${prodi}" di luar scope akun Anda (${me.program_studi})`);
        continue;
      }

      const assignedDosenId = dosenEmail ? dosenByEmail.get(dosenEmail) || null : null;

      // 1. Upsert students
      const existingStudent = await q<any[]>('SELECT id, dosen_id FROM students WHERE nim = ?', [nim]);
      if (existingStudent[0]) {
        await q(
          `UPDATE students
           SET nama = ?, program_studi = ?, angkatan = ?, gender = ?, dosen_id = COALESCE(?, dosen_id), updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [nama, prodi, angkatan, gender, assignedDosenId, existingStudent[0].id]
        );
        studentsUpdated++;
      } else {
        await q(
          `INSERT INTO students (id, nim, nama, program_studi, angkatan, gender, dosen_id)
           VALUES (UUID(), ?, ?, ?, ?, ?, ?)`,
          [nim, nama, prodi, angkatan, gender, assignedDosenId]
        );
        studentsInserted++;
      }

      // 2. Auto-create Mahasiswa account if not already linked
      const existingAcc = await q<any[]>(
        'SELECT id FROM user_profiles WHERE student_nim = ? LIMIT 1',
        [nim]
      );
      if (!existingAcc[0]) {
        const accountEmail = rawEmail || `${nim}@${cfg.email_domain}`;
        const emailConflict = await q<any[]>(
          'SELECT id FROM user_profiles WHERE LOWER(TRIM(email)) = ? LIMIT 1',
          [accountEmail]
        );
        if (emailConflict[0]) {
          errors.push(`Baris ${r + 1} (${nim}): email ${accountEmail} sudah dipakai akun lain, akun tidak dibuat`);
        } else {
          const rawPwd =
            cfg.password_mode === 'fixed' && cfg.fixed_password
              ? cfg.fixed_password
              : `${nim}${cfg.password_suffix || '@awelpso!2026'}`;
          const hash = await bcrypt.hash(rawPwd, 10);
          await q(
            `INSERT INTO user_profiles (email, full_name, password_hash, role, student_nim, is_active)
             VALUES (?, ?, ?, 'Mahasiswa', ?, 1)`,
            [accountEmail, nama, hash, nim]
          );
          accountsCreated++;
        }
      }
    }

    await logAudit(me, 'import_students', {
      detail: `Import mahasiswa: +${studentsInserted} baru, ${studentsUpdated} diperbarui, +${accountsCreated} akun login`,
    });

    return ok({
      success: true,
      studentsInserted,
      studentsUpdated,
      accountsCreated,
      skipped,
      errors: errors.slice(0, 15),
      passwordHint: buildPasswordHint(cfg),
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal mengimpor data mahasiswa');
  }
}
