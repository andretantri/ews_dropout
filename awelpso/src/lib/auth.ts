import { NextRequest } from 'next/server';
import { q } from '@/lib/db';

export interface SessionUser {
  id: string;
  email: string;
  role: string;
  student_nim: string | null;
}

const COOKIE = 'awelpso_user';

/** Baca user login dari cookie sesi. null = anonim. */
export async function getSessionUser(req: NextRequest): Promise<SessionUser | null> {
  try {
    const id = req.cookies.get(COOKIE)?.value;
    if (!id) return null;
    const rows = await q<any[]>(
      'SELECT id, email, role, student_nim, is_active FROM user_profiles WHERE id = ?',
      [decodeURIComponent(id)]
    );
    const u = rows[0];
    if (!u || !u.is_active) return null;
    return { id: u.id, email: u.email, role: u.role, student_nim: u.student_nim || null };
  } catch {
    return null;
  }
}

export const isPrivileged = (u: SessionUser | null) =>
  !!u && (u.role === 'Admin' || u.role === 'Program Studi');

/** Catat aktivitas untuk dipantau admin (best-effort, jangan gagalkan request). */
export async function logAudit(
  user: SessionUser | null,
  action: string,
  opts?: { student_id?: string | null; nim?: string | null; detail?: string | null }
) {
  try {
    await q(
      'INSERT INTO audit_log (user_id, email, role, action, student_id, nim, detail) VALUES (?,?,?,?,?,?,?)',
      [
        user?.id || null,
        user?.email || '',
        user?.role || '',
        action,
        opts?.student_id || null,
        opts?.nim || null,
        (opts?.detail || '').slice(0, 500),
      ]
    );
  } catch {
    // abaikan — audit tidak boleh menggagalkan alur utama
  }
}
