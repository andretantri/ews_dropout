import bcrypt from 'bcryptjs';
import { q } from '@/lib/db';

export interface StudentAccountConfig {
  password_mode: 'nim_suffix' | 'fixed';
  password_suffix: string;
  fixed_password: string;
  email_domain: string;
}

export const DEFAULT_STUDENT_ACCOUNT_CONFIG: StudentAccountConfig = {
  password_mode: 'nim_suffix',
  password_suffix: '@awelpso!2026',
  fixed_password: '',
  email_domain: 'student.politeknik.ac.id',
};

type QueryRunner = {
  query: (sql: string, params?: any[]) => Promise<[any, any]>;
};

export async function loadStudentAccountConfig(): Promise<StudentAccountConfig> {
  try {
    const rows = await q<any[]>('SELECT `value` FROM app_settings WHERE `key` = ?', ['student_account_config']);
    if (!rows[0]) return DEFAULT_STUDENT_ACCOUNT_CONFIG;
    const raw = typeof rows[0].value === 'string' ? JSON.parse(rows[0].value) : rows[0].value;
    return {
      password_mode: raw?.password_mode === 'fixed' ? 'fixed' : 'nim_suffix',
      password_suffix: String(raw?.password_suffix || '@awelpso!2026'),
      fixed_password: String(raw?.fixed_password || ''),
      email_domain: String(raw?.email_domain || 'student.politeknik.ac.id'),
    };
  } catch {
    return DEFAULT_STUDENT_ACCOUNT_CONFIG;
  }
}

export function buildStudentPasswordHint(cfg: StudentAccountConfig): string {
  if (cfg.password_mode === 'fixed' && cfg.fixed_password) {
    return 'Password tetap sesuai pengaturan Admin (Referensi Data → Pengaturan)';
  }
  return `<NIM>${cfg.password_suffix || '@awelpso!2026'}`;
}

export function buildStudentDefaultPassword(nim: string, cfg: StudentAccountConfig): string {
  if (cfg.password_mode === 'fixed' && cfg.fixed_password) {
    return cfg.fixed_password;
  }
  return `${nim}${cfg.password_suffix || '@awelpso!2026'}`;
}

/**
 * Pastikan mahasiswa memiliki akun login di user_profiles.
 * Jika sudah terdaftar (berdasarkan student_nim), skip dan kembalikan `created: false`.
 */
export async function ensureStudentAccount(
  runner: QueryRunner | null,
  params: { nim: string; nama: string; email?: string; config?: StudentAccountConfig }
): Promise<{ created: boolean; reason?: string }> {
  const exec = runner
    ? async (sql: string, vals?: any[]) => {
        const [rows] = await runner.query(sql, vals);
        return rows as any[];
      }
    : async (sql: string, vals?: any[]) => q<any[]>(sql, vals);

  const nim = params.nim.trim();
  if (!nim) return { created: false, reason: 'NIM kosong' };

  const existingAcc = await exec(
    'SELECT id FROM user_profiles WHERE TRIM(student_nim) = ? LIMIT 1',
    [nim]
  );
  if (existingAcc[0]) {
    return { created: false, reason: 'already_exists' };
  }

  const cfg = params.config || (await loadStudentAccountConfig());
  const accountEmail = (params.email || '').trim().toLowerCase() || `${nim}@${cfg.email_domain}`;

  const emailConflict = await exec(
    'SELECT id FROM user_profiles WHERE LOWER(TRIM(email)) = ? LIMIT 1',
    [accountEmail]
  );
  if (emailConflict[0]) {
    return { created: false, reason: `email_conflict:${accountEmail}` };
  }

  const rawPwd = buildStudentDefaultPassword(nim, cfg);
  const hash = await bcrypt.hash(rawPwd, 10);
  await exec(
    `INSERT INTO user_profiles (email, full_name, password_hash, role, student_nim, is_active)
     VALUES (?, ?, ?, 'Mahasiswa', ?, 1)`,
    [accountEmail, params.nama.trim() || nim, hash, nim]
  );
  return { created: true };
}
