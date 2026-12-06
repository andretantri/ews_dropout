import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { q } from '@/lib/db';
import { isValidRole, type UserRole } from '@/lib/rbac';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  student_nim: string | null;
  program_studi: string | null;
}

const COOKIE = 'awelpso_user';
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function getSessionSecret(): string {
  const explicit = process.env.AUTH_SECRET?.trim();
  if (explicit) return explicit;
  const dbPwd = process.env.DB_PASSWORD || '';
  if (process.env.NODE_ENV === 'production' && !dbPwd) {
    throw new Error('AUTH_SECRET belum di-set di environment production');
  }
  return crypto.createHash('sha256').update(`awelpso-session-v1:${dbPwd}`).digest('hex');
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(payloadB64).digest('base64url');
}

export function createSessionToken(userId: string): string {
  const payload = JSON.stringify({
    uid: userId,
    exp: Date.now() + SESSION_MAX_AGE * 1000,
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  return `${payloadB64}.${signPayload(payloadB64)}`;
}

export function verifySessionToken(token: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sig] = parts;
    const expected = signPayload(payloadB64);
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!parsed?.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return String(parsed.uid);
  } catch {
    return null;
  }
}

export function buildSessionCookie(userId: string): string {
  const token = createSessionToken(userId);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE}=${token}; Max-Age=${SESSION_MAX_AGE}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}

export function buildClearSessionCookie(): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secure}`;
}

/** Baca user login dari cookie sesi bertanda tangan. null = anonim / tidak valid. */
export async function getSessionUser(req: NextRequest): Promise<SessionUser | null> {
  try {
    const raw = req.cookies.get(COOKIE)?.value;
    if (!raw) return null;
    const userId = verifySessionToken(raw);
    if (!userId) return null;
    const rows = await q<any[]>(
      'SELECT id, email, full_name, role, student_nim, program_studi, is_active FROM user_profiles WHERE id = ?',
      [userId]
    );
    const u = rows[0];
    if (!u || !u.is_active || !isValidRole(u.role)) return null;
    const name: string = u.full_name || u.email.split('@')[0];
    return {
      id: u.id,
      email: u.email,
      name,
      role: u.role,
      initials: name.slice(0, 2).toUpperCase(),
      student_nim: u.student_nim || null,
      program_studi: u.program_studi || null,
    };
  } catch {
    return null;
  }
}

export const isPrivileged = (u: SessionUser | null) =>
  !!u && u.role === 'Admin';

/**
 * Buat klausa WHERE SQL untuk membatasi baris tabel `students` sesuai role.
 * Mengembalikan `{ clause, params }` tanpa kata kunci WHERE/AND di depan.
 */
export function studentScopeCondition(
  me: SessionUser,
  alias = ''
): { clause: string | null; params: any[]; empty?: boolean } {
  const col = (name: string) => (alias ? `${alias}.${name}` : name);
  if (me.role === 'Admin') {
    return { clause: null, params: [] };
  }
  if (me.role === 'Program Studi') {
    if (me.program_studi) {
      return { clause: `${col('program_studi')} = ?`, params: [me.program_studi] };
    }
    return { clause: null, params: [] };
  }
  if (me.role === 'Mahasiswa') {
    if (!me.student_nim) return { clause: '1 = 0', params: [], empty: true };
    return { clause: `${col('nim')} = ?`, params: [me.student_nim] };
  }
  // Dosen Wali
  return { clause: `${col('dosen_id')} = ?`, params: [me.id] };
}

/** Cek apakah user boleh mengakses baris student tertentu. null = boleh; string = alasan penolakan. */
export function canAccessStudent(
  me: SessionUser | null,
  student: { nim: string; dosen_id?: string | null; program_studi?: string | null }
): string | null {
  if (!me) return 'Belum login';
  if (me.role === 'Admin') return null;
  if (me.role === 'Program Studi') {
    if (!me.program_studi) return null;
    return student.program_studi === me.program_studi
      ? null
      : 'Akses ditolak: bukan mahasiswa program studi Anda';
  }
  if (me.role === 'Mahasiswa') {
    return me.student_nim && me.student_nim === student.nim
      ? null
      : 'Akses ditolak: bukan data Anda';
  }
  // Dosen Wali
  return student.dosen_id && student.dosen_id === me.id
    ? null
    : 'Akses ditolak: bukan mahasiswa bimbingan Anda';
}

/** Catat aktivitas untuk dipantau admin (best-effort, jangan gagalkan request). */
export async function logAudit(
  user: Pick<SessionUser, 'id' | 'email' | 'role'> | null,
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
